/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareContainersSandboxHostDriver` over a stand-in sandbox namespace and R2 bucket: it
 *          passes the shared `SandboxHost` conformance suite; it refuses to boot without its bindings; a sandbox gets
 *          the gateway's proxy environment and an owner marker; snapshots rest under the tenant's prefix with its
 *          metadata; `expose` needs the preview hostname.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked, so no workerd runs. The workerd run of the
 *           same driver against real containers is the Workers tier's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 2 to 5 and 7; Enforcement); ADR 0542.
 */
import { buildConfig } from "@stackra/config";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { SandboxSpec } from "#contracts/index";
import { SandboxConfig } from "#config/sandbox.config";
import { runSandboxHostConformance } from "#testing/functions/run-sandbox-host-conformance.function";
import {
  fakeBucket,
  fakeSandboxNamespace,
} from "#worker/__tests__/fixtures/fake-sandbox-namespace.fixture";
import { CloudflareContainersSandboxHostDriver } from "#worker/drivers/cloudflare-containers-sandbox-host.driver";

const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

/** A spec of `scopeId`. */
const spec = (scopeId: string, taskId = "task_1"): SandboxSpec => ({
  scopeId,
  taskId,
  actor: "agent",
  image: "sandbox",
  sizeClass: "small",
  region: "eu",
  egressProxy: "http://task_1:t@egress.internal:3128",
});

/** The driver with a preview hostname. */
const host = () =>
  new CloudflareContainersSandboxHostDriver(
    buildConfig(SandboxConfig, {
      values: {
        cloudflare: {
          binding: "SANDBOX",
          snapshotBucket: "SANDBOX_SNAPSHOTS",
          workdir: "/workspace",
          previewHostname: "run.example.com",
        },
      },
    }),
  );

let namespace: ReturnType<typeof fakeSandboxNamespace>;
let bucket: ReturnType<typeof fakeBucket>;

beforeEach(() => {
  namespace = fakeSandboxNamespace();
  bucket = fakeBucket();
  worker.bindings = { SANDBOX: namespace, SANDBOX_SNAPSHOTS: bucket };
});

describe(CloudflareContainersSandboxHostDriver, () => {
  it("passes the SandboxHost conformance suite", async () => {
    const results = await runSandboxHostConformance(host(), { spec });
    expect(results.filter((result) => result.mismatches.length > 0)).toEqual([]);
  });

  it("refuses to boot without its bindings", () => {
    worker.bindings = { SANDBOX_SNAPSHOTS: bucket };
    expect(host).toThrow(/bound as SANDBOX/);
    worker.bindings = { SANDBOX: namespace };
    expect(host).toThrow(/bound as SANDBOX_SNAPSHOTS/);
  });

  it("gives a sandbox the proxy environment and an owner marker, and keeps snapshots under the tenant", async () => {
    const driver = host();
    const ref = await driver.create(spec("ten_1"));
    const object = namespace.objects.get(`ten_1/${ref.id}`);
    expect(object?.env["HTTPS_PROXY"]).toBe("http://task_1:t@egress.internal:3128");
    expect(new TextDecoder().decode(object?.files.get("/etc/stackra-owner"))).toBe("ten_1");
    await driver.writeFile(ref, "/workspace/a.txt", "a");
    const snapshot = await driver.snapshot(ref);
    expect(snapshot.id.startsWith(`ten_1/${ref.id}/`)).toBe(true);
    expect(bucket.keys()).toEqual([snapshot.id]);
    expect((await driver.expose(ref, 5173)).upstream).toBe("https://5173-sandbox.run.example.com");
  });

  it("refuses expose without a preview hostname", async () => {
    const driver = new CloudflareContainersSandboxHostDriver(buildConfig(SandboxConfig, {}));
    const ref = await driver.create(spec("ten_1"));
    await expect(driver.expose(ref, 80)).rejects.toMatchObject({ code: "sandbox_host_failed" });
  });
});
