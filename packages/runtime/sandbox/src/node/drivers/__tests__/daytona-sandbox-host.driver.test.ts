/**
 * Stackra file contract:
 * Purpose: unit tests of `DaytonaSandboxHostDriver` over a stand-in Daytona API: `create` refuses without the key or
 *          the gateway range, posts the sandbox with the tenant labels, the blocked network and the proxy environment,
 *          and waits until it is started; `exec` sends one quoted line under `timeout`; files go through `base64`;
 *          another tenant's sandbox is "not found"; `snapshot` refuses; `destroy` deletes only the tenant's own.
 * Boundary: test only; the global `fetch` is replaced, so no request leaves.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 2 to 5).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { SandboxSpec } from "#contracts/index";
import { SandboxConfig } from "#config/sandbox.config";
import { DaytonaSandboxHostDriver } from "#node/drivers/daytona-sandbox-host.driver";

/** A secret store holding `values` by name. */
const secretsOf = (values: Readonly<Record<string, string>>): SecretStore =>
  new (class extends SecretStore {
    get(name: string): string | undefined {
      return values[name];
    }
  })();

const SPEC: SandboxSpec = {
  scopeId: "ten_1",
  taskId: "task_1",
  actor: "agent",
  image: "agent-node-22",
  sizeClass: "small",
  region: "eu",
  egressProxy: "http://task_1:t@egress:3128",
};

/** What the stand-in API saw. */
let seen: { method: string; path: string; body: Record<string, unknown> | undefined }[];

/** The stand-in API's answer to the toolbox, by command. */
let toolbox: (command: string) => { exitCode: number; result: string };

beforeEach(() => {
  seen = [];
  toolbox = () => ({ exitCode: 0, result: "" });
  let polls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = url.replace("https://daytona.test/api", "");
      const body =
        init.body === undefined
          ? undefined
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      seen.push({ method: init.method ?? "GET", path, body });
      if (init.method === "POST" && path === "/sandbox")
        return json({ id: "d1", state: "creating" });
      if (path === "/sandbox/d1" && init.method === "GET") {
        polls += 1;
        return json({
          id: "d1",
          state: polls > 1 ? "started" : "starting",
          labels: { "stackra.scope": "ten_1" },
        });
      }
      if (path.startsWith("/toolbox/d1/toolbox/process/execute"))
        return json(toolbox(String(body?.["command"])));
      if (path === "/sandbox/d1/ports/5173/preview-url")
        return json({ url: "https://5173-d1.proxy.daytona.test" });
      if (path === "/sandbox/d1" && init.method === "DELETE")
        return new Response("", { status: 200 });
      return new Response("", { status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The driver with the key and range set, or as `values` say. */
const host = (
  values: Record<string, unknown> = {
    daytona: { apiUrl: "https://daytona.test/api", egressCidr: "203.0.113.10/32" },
  },
) =>
  new DaytonaSandboxHostDriver(
    buildConfig(SandboxConfig, { values, secrets: secretsOf({ SANDBOX_DAYTONA_API_KEY: "dk" }) }),
  );

/** A 200 JSON response with `value` as its body. */
const json = (value: unknown): Response => new Response(JSON.stringify(value), { status: 200 });

describe(DaytonaSandboxHostDriver, () => {
  it("refuses to create without the gateway range", async () => {
    await expect(
      host({ daytona: { apiUrl: "https://daytona.test/api" } }).create(SPEC),
    ).rejects.toMatchObject({
      code: "sandbox_host_failed",
    });
    expect(seen).toEqual([]);
  });

  it("creates a fenced, labelled sandbox and waits until it starts", async () => {
    const ref = await host().create(SPEC);
    expect(ref).toEqual({ id: "d1", scopeId: "ten_1", taskId: "task_1", region: "eu" });
    expect(seen[0]?.body).toMatchObject({
      snapshot: "agent-node-22",
      target: "eu",
      networkBlockAll: false,
      networkAllowList: "203.0.113.10/32",
      labels: { "stackra.scope": "ten_1", "stackra.task": "task_1" },
      env: { HTTPS_PROXY: "http://task_1:t@egress:3128" },
    });
    expect(seen.filter((call) => call.path === "/sandbox/d1")).toHaveLength(2);
  });

  it("runs one quoted line under timeout, and files through base64", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    toolbox = (command) =>
      command.startsWith("'base64'")
        ? { exitCode: 0, result: "aGk=\n" }
        : { exitCode: 0, result: "ok\n" };
    const result = await driver.exec(ref, { command: ["echo", "it's"], timeoutMs: 2000 });
    expect(result).toMatchObject({ exitCode: 0, stdout: "ok\n", timedOut: false });
    expect(seen.at(-1)?.body).toMatchObject({
      command: "'timeout' '-s' 'KILL' '2s' 'echo' 'it'\\''s'",
      timeout: 7,
    });
    expect(new TextDecoder().decode(await driver.readFile(ref, "/workspace/a"))).toBe("hi");
    await driver.writeFile(ref, "/workspace/b", "hi");
    expect(String(seen.at(-1)?.body?.["command"])).toContain("base64 -d");
    expect((await driver.expose(ref, 5173)).upstream).toBe("https://5173-d1.proxy.daytona.test");
  });

  it("treats another tenant's sandbox as not found, refuses snapshots, and deletes only its own", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    await expect(
      driver.exec({ ...ref, scopeId: "ten_2" }, { command: ["true"], timeoutMs: 1000 }),
    ).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    await expect(driver.snapshot()).rejects.toMatchObject({ code: "sandbox_host_failed" });
    await expect(driver.restore()).rejects.toMatchObject({ code: "sandbox_host_failed" });
    await driver.destroy({ ...ref, scopeId: "ten_2" });
    expect(seen.some((call) => call.method === "DELETE")).toBe(false);
    await driver.destroy(ref);
    expect(seen.at(-1)).toMatchObject({ method: "DELETE", path: "/sandbox/d1" });
  });
});
