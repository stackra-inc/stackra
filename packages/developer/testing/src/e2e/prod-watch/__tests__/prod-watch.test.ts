/**
 * Stackra file contract:
 * Purpose: unit tests of the production watch (STA-3695): each fault rule fires on a page that triggers it (an uncaught
 *          error, a first-party console error and 5xx response, a broken image, horizontal overflow, an empty
 *          heading) and a third party's console error and failed request do not; first-party writes are answered in
 *          the browser and reads go through; one fault across locales, devices and colour schemes has one signature
 *          and one group, and a quieted one none; a new fault opens an issue and a repeat comments on the open one;
 *          the Linear driver finds, creates and comments through GraphQL with the signature marker; the findings file
 *          gets one JSON line per fault; and the preset covers English and Arabic, desktop and phone, light and dark.
 * Boundary: test only; a fake page stands in for Playwright's (its events, `evaluate` and `route`), `@playwright/test`
 *           is mocked to its device table, and a fake fetch stands in for Linear. Writes one file under the system
 *           temporary folder, removed afterwards.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3695.
 */
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import type { Page } from "@playwright/test";
import { vi } from "vitest";

import { appendFaults } from "#e2e/prod-watch/append-faults.function";
import { blockWrites } from "#e2e/prod-watch/block-writes.function";
import { dedupeFaults } from "#e2e/prod-watch/dedupe-faults.function";
import { faultSignature } from "#e2e/prod-watch/fault-signature.function";
import type { FaultTracker } from "#e2e/prod-watch/fault-tracker.type";
import { fileFaults } from "#e2e/prod-watch/file-faults.function";
import { linearFaultTracker } from "#e2e/prod-watch/linear-fault-tracker.function";
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";
import { prodWatchPreset } from "#e2e/prod-watch/prod-watch-preset.function";
import { watchFaults } from "#e2e/prod-watch/watch-faults.function";

vi.mock("@playwright/test", () => ({
  devices: {
    "Desktop Chrome": { browserName: "chromium" },
    "Pixel 7": { browserName: "chromium", isMobile: true },
  },
}));

const FIRST = { firstParty: ["tanel.app"] };

/** A fake page at `url` whose rendered state is `rendered`. */
function fakePage(
  url: string,
  rendered = { images: [] as string[], overflow: 0, viewport: 390, headings: [] as string[] },
) {
  const events = new EventEmitter();
  let handler: ((route: unknown) => Promise<void>) | undefined;
  const page = {
    on: (event: string, listener: (...args: unknown[]) => void) => events.on(event, listener),
    url: () => url,
    evaluate: async () => rendered,
    route: async (_pattern: string, next: (route: unknown) => Promise<void>) => {
      handler = next;
    },
  } as unknown as Page;
  /** Sends a request through the installed route and says what the route did. */
  const request = async (method: string, target: string) => {
    let outcome = "";
    await handler?.({
      request: () => ({ method: () => method, url: () => target }),
      continue: async () => {
        outcome = "continued";
      },
      fulfill: async (answer: { status: number }) => {
        outcome = `answered ${answer.status}`;
      },
    });
    return outcome;
  };
  return { page, events, request };
}

/** A console message of `type` from `source`. */
const consoleMessage = (type: string, text: string, source: string) => ({
  type: () => type,
  text: () => text,
  location: () => ({ url: source }),
});

/** A response with `status` for `method url`. */
const response = (status: number, method: string, url: string) => ({
  status: () => status,
  url: () => url,
  request: () => ({ method: () => method }),
});

describe("watchFaults", () => {
  it("fires each rule on a page that triggers it, and ignores a third party's noise", async () => {
    const { page, events } = fakePage("https://tanel.app/ar/pricing?plan=pro", {
      images: ["https://tanel.app/hero.webp"],
      overflow: 431,
      viewport: 390,
      headings: ["h1"],
    });
    const watch = watchFaults(page, FIRST);
    events.emit("pageerror", new Error("Cannot read properties of undefined (reading 'price')"));
    events.emit(
      "console",
      consoleMessage("error", "Hydration failed", "https://tanel.app/assets/app.js"),
    );
    events.emit(
      "console",
      consoleMessage("error", "gtm blocked", "https://www.googletagmanager.com/gtm.js"),
    );
    events.emit(
      "console",
      consoleMessage("warning", "deprecated", "https://tanel.app/assets/app.js"),
    );
    events.emit("response", response(500, "GET", "https://api.tanel.app/v1/plans"));
    events.emit("response", response(404, "GET", "https://cdn.thirdparty.example/pixel.gif"));
    events.emit("response", response(200, "GET", "https://api.tanel.app/v1/me"));
    expect((await watch.faults()).map(({ kind, path, detail }) => [kind, path, detail])).toEqual([
      ["pageerror", "/ar/pricing", "Cannot read properties of undefined (reading 'price')"],
      ["console", "/ar/pricing", "Hydration failed"],
      ["response", "/ar/pricing", "500 GET https://api.tanel.app/v1/plans"],
      ["image", "/ar/pricing", "https://tanel.app/hero.webp"],
      ["overflow", "/ar/pricing", "431px wide in a 390px viewport"],
      ["empty-heading", "/ar/pricing", "empty h1"],
    ]);
  });

  it("finds nothing on a clean page", async () => {
    const { page } = fakePage("https://tanel.app/en/");
    expect(await watchFaults(page, FIRST).faults()).toEqual([]);
  });
});

describe("blockWrites", () => {
  it("answers first-party writes in the browser and lets reads and third parties through", async () => {
    const { page, request } = fakePage("https://tanel.app/en/contact");
    const writes = await blockWrites(page, FIRST);
    expect(await request("POST", "https://api.tanel.app/v1/contact")).toBe("answered 200");
    expect(await request("DELETE", "https://tanel.app/session")).toBe("answered 200");
    expect(await request("GET", "https://api.tanel.app/v1/plans")).toBe("continued");
    expect(await request("POST", "https://www.google-analytics.com/collect")).toBe("continued");
    expect(writes).toEqual([
      "POST https://api.tanel.app/v1/contact",
      "DELETE https://tanel.app/session",
    ]);
  });
});

/** The same 500 on an order page, seen in `project` with `locale` and order `id`. */
const fault = (project: string, locale: string, id: number): ProdFault => ({
  kind: "response",
  path: `/${locale}/orders/${id}`,
  detail: `500 GET https://api.tanel.app/orders/${id}?trace=${id}`,
  spec: "orders › opens an order",
  project,
});

describe("faultSignature and dedupeFaults", () => {
  it("gives one fault across variants and runs one signature and one group", () => {
    const faults = [
      fault("en-phone-dark", "en", 41),
      fault("ar-desktop-light", "ar", 42),
      fault("en-desktop-dark", "en", 43),
    ];
    expect(new Set(faults.map(faultSignature)).size).toBe(1);
    expect(faultSignature(faults[0] as ProdFault)).toBe(
      "response | orders › opens an order | /:locale/orders/:n | :n GET https://api.tanel.app/orders/:n",
    );
    const groups = dedupeFaults(faults);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      count: 3,
      projects: ["ar-desktop-light", "en-desktop-dark", "en-phone-dark"],
    });
  });

  it("keeps different faults apart and leaves a quieted one out", () => {
    const overflow: ProdFault = {
      kind: "overflow",
      path: "/en/",
      detail: "431px wide in a 390px viewport",
    };
    const groups = dedupeFaults(
      [fault("en-phone-dark", "en", 1), overflow],
      [{ match: "overflow | ", reason: "the hero carousel, fixed in STA-1" }],
    );
    expect(groups.map((group) => group.first.kind)).toEqual(["response"]);
  });
});

describe("fileFaults", () => {
  it("opens an issue for a new fault and comments on the open one for a repeat", async () => {
    const calls: string[] = [];
    const open = new Map([["old-signature", "ISSUE-1"]]);
    const tracker: FaultTracker = {
      findOpen: async (signature) => open.get(signature),
      create: async (group) => {
        calls.push(`create ${group.signature}`);
        return "ISSUE-2";
      },
      comment: async (id, group) => {
        calls.push(`comment ${id} ${group.signature}`);
      },
    };
    const first: ProdFault = { kind: "console", path: "/", detail: "x" };
    const result = await fileFaults(
      [
        { signature: "old-signature", first, count: 2, projects: [] },
        { signature: "new-signature", first, count: 1, projects: [] },
      ],
      tracker,
    );
    expect(result).toEqual({ created: ["ISSUE-2"], commented: ["ISSUE-1"] });
    expect(calls).toEqual(["comment ISSUE-1 old-signature", "create new-signature"]);
  });
});

describe("linearFaultTracker", () => {
  it("finds by the signature marker, creates in the team and comments, with the key only in the header", async () => {
    const bodies: { query: string; variables: Record<string, unknown> }[] = [];
    const auth: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as {
        query: string;
        variables: Record<string, unknown>;
      };
      bodies.push(body);
      auth.push((init.headers as Record<string, string>)["authorization"] ?? "");
      const data = body.query.includes("issueCreate")
        ? { issueCreate: { issue: { id: "lin-2" } } }
        : body.query.includes("commentCreate")
          ? { commentCreate: { success: true } }
          : { issues: { nodes: [] } };
      return new Response(JSON.stringify({ data }));
    }) as typeof fetch;
    const tracker = linearFaultTracker({ apiKey: "lin_api_key", teamId: "team-1", fetch: fetcher });
    const group = {
      signature: "console |  | / | x",
      first: { kind: "console" as const, path: "/", detail: "x" },
      count: 1,
      projects: [],
    };
    expect(await tracker.findOpen(group.signature)).toBeUndefined();
    // The marker is the signature's SHA-256, which Linear's markdown round trip cannot change.
    const marker = `prod-watch-signature: ${createHash("sha256").update(group.signature).digest("hex")}`;
    expect(bodies[0]?.variables).toEqual({ marker });
    expect(await tracker.create(group)).toBe("lin-2");
    expect(JSON.stringify(bodies[1]?.variables)).toContain(marker);
    // The readable signature still travels in the description.
    expect(JSON.stringify(bodies[1]?.variables)).toContain("console |  | / | x");
    expect(JSON.stringify(bodies[1]?.variables)).toContain("team-1");
    await tracker.comment("lin-1", group);
    expect(bodies[2]?.variables).toMatchObject({ input: { issueId: "lin-1" } });
    expect(auth).toEqual(["lin_api_key", "lin_api_key", "lin_api_key"]);
    expect(JSON.stringify(bodies)).not.toContain("lin_api_key");
  });

  it("throws on a GraphQL error", async () => {
    const fetcher = (async () =>
      new Response(
        JSON.stringify({ errors: [{ message: "Authentication required" }] }),
      )) as typeof fetch;
    await expect(
      linearFaultTracker({ apiKey: "k", teamId: "t", fetch: fetcher }).findOpen("s"),
    ).rejects.toThrow("Linear refused the call: Authentication required");
  });
});

describe("appendFaults", () => {
  it("writes one JSON line per fault with its signature and time", () => {
    const folder = mkdtempSync(join(tmpdir(), "prod-watch-"));
    try {
      const file = join(folder, "nested", "findings.jsonl");
      appendFaults(
        file,
        [{ kind: "overflow", path: "/en/", detail: "431px" }],
        new Date("2026-12-08T00:00:00Z"),
      );
      appendFaults(file, []);
      const lines = readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as Record<string, unknown>);
      expect(lines).toEqual([
        {
          at: "2026-12-08T00:00:00.000Z",
          signature: "overflow |  | /:locale/ | :npx",
          kind: "overflow",
          path: "/en/",
          detail: "431px",
        },
      ]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe("prodWatchPreset", () => {
  it("runs the prod specs read-only against the live origin in every locale, device and scheme", () => {
    const config = prodWatchPreset({ root: "/repo/apps/e2e/prod", baseURL: "https://tanel.app" });
    expect(config.testMatch).toEqual(/\.prod\.test\.ts$/);
    expect(config.webServer).toBeUndefined();
    expect(config.retries).toBe(1);
    expect(config.use).toMatchObject({ baseURL: "https://tanel.app" });
    expect(config.projects?.map((project) => project.name)).toEqual([
      "en-desktop-light",
      "en-desktop-dark",
      "en-phone-light",
      "en-phone-dark",
      "ar-desktop-light",
      "ar-desktop-dark",
      "ar-phone-light",
      "ar-phone-dark",
    ]);
    expect(config.projects?.[7]?.use).toMatchObject({
      locale: "ar",
      colorScheme: "dark",
      isMobile: true,
    });
  });
});
