/**
 * Stackra file contract:
 * Purpose: unit tests of the uptime API fallback (STA-3706): `uptimeMonitorSpec` builds the same monitor for each kind
 *          of target; `applyUptimeMonitors` creates a missing monitor, updates a changed one with the whole spec, leaves
 *          a matching one and one the runway does not list alone, follows the list's pagination (never off the Better
 *          Stack origin, so the token goes nowhere else) and writes nothing in a dry run; a refused call names the method, path and status and never the token; `listUptimeMonitors`
 *          reports name and status; and `runUptimeCommand` plans without a token, refuses `list` and `apply` without
 *          one (exit 2), and exits 1 when a monitor is down. With no fetch given the calls go through `outboundFetch`: a Better Stack that
 *          never answers is `request_timed_out` after `uptimeTimeout` (10 s), or the caller's own time.
 * Boundary: test only; a fake fetch stands in for the Better Stack Uptime API, so nothing leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3706; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { rootRunway, TEMPLATE_ROOT } from "#core/__tests__/fixtures/runways.fixture";
import { InfraObservabilityConfig$ } from "#core/constants/infra-observability-config-schema.constant";
import { UptimeApiError } from "#core/errors/uptime-api.error";
import { uptimeMonitorSpec } from "#core/functions/uptime-monitor-spec.function";
import type { ObservabilityPlan } from "#core/types/observability-plan.type";
import { applyUptimeMonitors } from "#node/functions/apply-uptime-monitors.function";
import { listUptimeMonitors } from "#node/functions/list-uptime-monitors.function";
import { runUptimeCommand } from "#node/functions/run-uptime-command.function";

type Target = ObservabilityPlan["uptime"][number];

/** A plain target with `overrides`. */
const target = (overrides: Partial<Target> = {}): Target => ({
  environment: "production",
  name: "site",
  url: "https://tanel.app",
  checkFrequencySeconds: 60,
  expectedStatusCodes: null,
  keyword: null,
  package: null,
  ...overrides,
});

/** A fake Uptime API holding `monitors`, recording every call. */
function fakeApi(monitors: { id: string; attributes: Record<string, unknown> }[], status = 200) {
  const calls: { method: string; url: string; body?: unknown; auth: string }[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({
      method,
      url,
      auth: headers["authorization"] ?? "",
      ...(init?.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
    });
    if (status !== 200)
      return new Response(JSON.stringify({ errors: ["Invalid Team API token"] }), { status });
    if (method !== "GET") return new Response("{}", { status: 201 });
    // Two pages, to prove the client follows `pagination.next`.
    const second = url.includes("cursor=2");
    const half = Math.ceil(monitors.length / 2);
    return new Response(
      JSON.stringify({
        data: second ? monitors.slice(half) : monitors.slice(0, half),
        pagination: {
          next: second ? null : "https://uptime.betterstack.com/api/v2/monitors?cursor=2",
        },
      }),
    );
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("uptimeMonitorSpec", () => {
  it("builds the monitor for each kind of target", () => {
    expect(uptimeMonitorSpec("tanel", target())).toEqual({
      pronounceable_name: "tanel production site",
      url: "https://tanel.app",
      check_frequency: 60,
      monitor_type: "status",
      email: true,
      push: true,
    });
    expect(uptimeMonitorSpec("tanel", target({ keyword: "Tanel" }))).toMatchObject({
      monitor_type: "keyword",
      required_keyword: "Tanel",
    });
    expect(uptimeMonitorSpec("tanel", target({ expectedStatusCodes: [200, 301] }))).toMatchObject({
      monitor_type: "expected_status_code",
      expected_status_codes: [200, 301],
    });
    const install = uptimeMonitorSpec("tanel", target({ package: "@stackra/cli" }));
    expect(install.monitor_type).toBe("playwright");
    expect(install.scenario_name).toBe("tanel production site");
    expect(install.playwright_script).toContain("@stackra/cli");
  });
});

describe("applyUptimeMonitors", () => {
  const site = uptimeMonitorSpec("tanel", target());
  const api = uptimeMonitorSpec("tanel", target({ name: "api", url: "https://api.tanel.app" }));
  const docs = uptimeMonitorSpec("tanel", target({ name: "docs", url: "https://docs.tanel.app" }));

  it("creates the missing, updates the changed, and leaves the matching and the unlisted alone", async () => {
    const { calls, fetcher } = fakeApi([
      { id: "1", attributes: { ...site, status: "up" } },
      { id: "2", attributes: { ...api, check_frequency: 180, status: "up" } },
      {
        id: "3",
        attributes: { pronounceable_name: "someone's own", url: "https://x.y", status: "up" },
      },
    ]);
    const result = await applyUptimeMonitors({
      token: "t0k3n",
      specs: [site, api, docs],
      fetch: fetcher,
    });
    expect(result).toEqual({
      created: ["tanel production docs"],
      updated: ["tanel production api"],
      unchanged: ["tanel production site"],
    });
    const writes = calls.filter((call) => call.method !== "GET");
    expect(writes).toEqual([
      {
        method: "PATCH",
        url: "https://uptime.betterstack.com/api/v2/monitors/2",
        body: api,
        auth: "Bearer t0k3n",
      },
      {
        method: "POST",
        url: "https://uptime.betterstack.com/api/v2/monitors",
        body: docs,
        auth: "Bearer t0k3n",
      },
    ]);
    // Both pages were read.
    expect(calls.filter((call) => call.method === "GET")).toHaveLength(2);
  });

  it("writes nothing in a dry run", async () => {
    const { calls, fetcher } = fakeApi([]);
    const result = await applyUptimeMonitors({
      token: "t",
      specs: [site],
      dryRun: true,
      fetch: fetcher,
    });
    expect(result.created).toEqual(["tanel production site"]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  it("names a refused call without the token", async () => {
    const { fetcher } = fakeApi([], 401);
    const refused = applyUptimeMonitors({ token: "s3cret", specs: [site], fetch: fetcher });
    await expect(refused).rejects.toBeInstanceOf(UptimeApiError);
    await expect(refused).rejects.toThrow(
      "Better Stack refused GET /api/v2/monitors with HTTP 401: Invalid Team API token",
    );
    await expect(refused).rejects.not.toThrow("s3cret");
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A global fetch whose upstream never answers: each request settles only when its own signal aborts. */
function hangingUpstream() {
  const fetcher = vi.fn(
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () => {
          reject(request.signal.reason);
        });
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("uptime API timeout", () => {
  it("gives up on an API that never answers after the shipped 10 s, trying a GET twice", async () => {
    vi.useFakeTimers();
    const fetcher = hangingUpstream();
    const pending = listUptimeMonitors({ token: "s3cret" }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(10_000 * 2 + 10_000);
    expect(await pending).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(10),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]?.[0].headers.get("authorization")).toBe("Bearer s3cret");
  });

  it("takes the caller's configured time, and the shipped config defaults to 10 s", async () => {
    vi.useFakeTimers();
    const fetcher = hangingUpstream();
    const pending = applyUptimeMonitors({
      token: "s3cret",
      specs: [uptimeMonitorSpec("acme", target())],
      timeout: Duration.seconds(3),
    }).catch((error: unknown) => error);
    // The list is a GET (two attempts of 3 s); the apply never reaches a write against a hanging list.
    await vi.advanceTimersByTimeAsync(3000 * 2 + 10_000);
    expect(await pending).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(3),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(InfraObservabilityConfig$.parse({}).uptimeTimeout).toBe(Duration.seconds(10));
  });
});

describe("uptime API pagination", () => {
  it("never follows a next page link off the Better Stack origin, so the token stays there", async () => {
    const calls: string[] = [];
    const fetcher = (async (input: string | URL | Request) => {
      calls.push(String(input));
      return new Response(
        JSON.stringify({
          data: [],
          pagination: { next: "https://collector.example/api/v2/monitors?cursor=2" },
        }),
      );
    }) as typeof fetch;
    await expect(listUptimeMonitors({ token: "s3cret", fetch: fetcher })).rejects.toThrow(
      "it was not followed",
    );
    expect(calls).toEqual(["https://uptime.betterstack.com/api/v2/monitors?per_page=250"]);
  });
});

describe("listUptimeMonitors", () => {
  it("reports each monitor's name, URL, type and status, sorted by name", async () => {
    const { fetcher } = fakeApi([
      {
        id: "2",
        attributes: {
          pronounceable_name: "b",
          url: "https://b",
          monitor_type: "status",
          status: "down",
        },
      },
      {
        id: "1",
        attributes: {
          pronounceable_name: "a",
          url: "https://a",
          monitor_type: "keyword",
          status: "up",
        },
      },
    ]);
    expect(await listUptimeMonitors({ token: "t", fetch: fetcher })).toEqual([
      { id: "1", name: "a", url: "https://a", type: "keyword", status: "up" },
      { id: "2", name: "b", url: "https://b", type: "status", status: "down" },
    ]);
  });
});

describe("runUptimeCommand", () => {
  const root = rootRunway({
    ...TEMPLATE_ROOT,
    project: "tanel",
    observability: {
      ...TEMPLATE_ROOT.observability,
      uptime: [{ environment: "production", name: "site", url: "https://tanel.app" }],
    },
  });

  /** Runs the command with `env` and a fake API, capturing its output. */
  async function run(
    argv: string[],
    env: Record<string, string> = {},
    monitors: Parameters<typeof fakeApi>[0] = [],
  ) {
    const out: string[] = [];
    const err: string[] = [];
    const code = await runUptimeCommand(argv, {
      env,
      readRoot: () => root,
      out: (line) => out.push(line),
      err: (line) => err.push(line),
      fetch: fakeApi(monitors).fetcher,
    });
    return { code, out, err };
  }

  it("plans the runway's monitors without a token", async () => {
    const { code, out } = await run(["plan"]);
    expect(code).toBe(0);
    expect(out).toEqual(["tanel production site  status  https://tanel.app"]);
  });

  it("refuses list and apply without the token from the vault, and a bad command", async () => {
    for (const argv of [["list"], ["apply"]]) {
      const { code, err } = await run(argv);
      expect(code).toBe(2);
      expect(err.join("\n")).toContain("BETTERSTACK_UPTIME_API_TOKEN is not set");
    }
    expect((await run(["delete"])).code).toBe(2);
    expect((await run(["plan", "--dry-run"])).code).toBe(2);
  });

  it("applies with the token, and list exits 1 when a monitor is down", async () => {
    const env = { BETTERSTACK_UPTIME_API_TOKEN: "t" };
    const applied = await run(["apply", "--dry-run"], env);
    expect(applied).toMatchObject({ code: 0, out: ["would create  tanel production site"] });
    const listed = await run(["list"], env, [
      {
        id: "1",
        attributes: {
          pronounceable_name: "tanel production site",
          url: "https://tanel.app",
          status: "down",
        },
      },
    ]);
    expect(listed.code).toBe(1);
    expect(listed.out).toEqual(["down  tanel production site  https://tanel.app"]);
  });
});
