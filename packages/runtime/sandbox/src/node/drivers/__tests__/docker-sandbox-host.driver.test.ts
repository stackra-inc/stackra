/**
 * Stackra file contract:
 * Purpose: unit tests of `DockerSandboxHostDriver` over a scripted docker CLI: `create` refuses a network that is not
 *          `--internal` and a spec with no gateway, and starts the container on the fenced network with the tenant
 *          label and the proxy environment; `exec` runs under `timeout -s KILL` and reports a kill as a timeout;
 *          another tenant's ref is "not found"; files go through `cat` and `sh`; `restore` refuses another tenant's
 *          snapshot image; `destroy` removes only the tenant's own container; the ownership check fails closed for an
 *          empty tenant (an unlabelled container reads back "") and for a name that is not a sandbox's.
 * Boundary: test only; `runDocker` is replaced, so no docker runs. The real conformance run against Docker is the
 *           integration tier's (a CI job with a Docker daemon).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 2 to 5).
 */
import { buildConfig } from "@stackra/config";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { SandboxSpec } from "#contracts/index";
import { SandboxConfig } from "#config/sandbox.config";
import { DockerSandboxHostDriver } from "#node/drivers/docker-sandbox-host.driver";
import type { DockerRunResult } from "#node/types/docker-run-result.type";

const docker = vi.hoisted(() => ({
  calls: [] as string[][],
  answer: (_args: readonly string[]): Partial<DockerRunResult> => ({ code: 0 }),
}));

vi.mock("#node/functions/run-docker.function", () => ({
  runDocker: async (_binary: string, args: readonly string[]) => {
    docker.calls.push([...args]);
    const answer = docker.answer(args);
    return { code: 0, stdout: Buffer.alloc(0), stderr: "", timedOut: false, ...answer };
  },
}));

const SPEC: SandboxSpec = {
  scopeId: "ten_1",
  taskId: "task_1",
  actor: "agent",
  image: "ghcr.io/acme/agent@sha256:abc",
  sizeClass: "small",
  region: "eu",
  egressProxy: "http://task_1:t@egress:3128",
};

/** A scripted docker: an internal network, and every container labelled `ten_1`. */
const ordinary = (args: readonly string[]): Partial<DockerRunResult> => {
  if (args[0] === "network") return { stdout: Buffer.from("true\n") };
  if ((args[0] === "container" || args[0] === "image") && args[1] === "inspect")
    return { stdout: Buffer.from("ten_1\n") };
  if (args.includes("cat")) return { stdout: Buffer.from([0, 1, 2]) };
  return { code: 0 };
};

const host = () => new DockerSandboxHostDriver(buildConfig(SandboxConfig, {}));

beforeEach(() => {
  docker.calls = [];
  docker.answer = ordinary;
});

describe(DockerSandboxHostDriver, () => {
  it("refuses a network that is not internal, and a spec with no gateway", async () => {
    docker.answer = (args) =>
      args[0] === "network" ? { stdout: Buffer.from("false\n") } : { code: 0 };
    await expect(host().create(SPEC)).rejects.toMatchObject({ code: "sandbox_host_failed" });
    await expect(host().create({ ...SPEC, egressProxy: "" })).rejects.toMatchObject({
      code: "sandbox_host_failed",
    });
    expect(docker.calls.some((call) => call[0] === "run")).toBe(false);
  });

  it("starts the container on the fenced network with its label and the proxy environment", async () => {
    const ref = await host().create(SPEC);
    expect(ref).toMatchObject({ scopeId: "ten_1", taskId: "task_1", region: "eu" });
    const run = docker.calls.find((call) => call[0] === "run") ?? [];
    expect(run).toEqual(
      expect.arrayContaining(["--network", "stackra-sandbox-egress", "stackra.scope=ten_1"]),
    );
    expect(run).toContain("HTTPS_PROXY=http://task_1:t@egress:3128");
    expect(run).toContain(SPEC.image);
  });

  it("runs a command under timeout and reports a kill at the limit as a timeout", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    docker.answer = (args) => (args[0] === "exec" ? { code: 137 } : ordinary(args));
    const result = await driver.exec(ref, {
      command: ["sleep", "9"],
      timeoutMs: 0,
      cwd: "/workspace",
      env: { A: "1" },
    });
    expect(result.timedOut).toBe(true);
    const exec = docker.calls.find((call) => call[0] === "exec") ?? [];
    expect(exec).toEqual([
      "exec",
      "-i",
      "-w",
      "/workspace",
      "-e",
      "A=1",
      ref.id,
      "timeout",
      "-s",
      "KILL",
      "1s",
      "sleep",
      "9",
    ]);
  });

  it("treats another tenant's ref as not found and removes only its own containers", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    const stranger = { ...ref, scopeId: "ten_2" };
    await expect(
      driver.exec(stranger, { command: ["true"], timeoutMs: 1000 }),
    ).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    await driver.destroy(stranger);
    expect(docker.calls.some((call) => call[0] === "rm")).toBe(false);
    await driver.destroy(ref);
    expect(docker.calls.find((call) => call[0] === "rm")).toEqual(["rm", "-f", ref.id]);
  });

  it("fails closed for an empty tenant and for a container that is not a sandbox", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    const run = { command: ["true"], timeoutMs: 1000 };
    // Every container reads back an empty label, as an unlabelled one (the gateway, a database) does.
    docker.answer = (args) =>
      args[1] === "inspect" ? { stdout: Buffer.from("\n") } : ordinary(args);
    const scopeless = { ...ref, scopeId: "" };
    await expect(driver.exec(scopeless, run)).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    await driver.destroy(scopeless);
    expect(docker.calls.some((call) => call[0] === "rm")).toBe(false);
    const orphan = { id: "postgres:16", sandboxId: ref.id, scopeId: "", region: "eu" };
    await expect(driver.restore(orphan, { ...SPEC, scopeId: "" })).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    await expect(driver.create({ ...SPEC, scopeId: "" })).rejects.toMatchObject({
      code: "sandbox_host_failed",
    });
    // A name outside the sandbox prefix is never looked up, even with the right tenant.
    docker.calls = [];
    docker.answer = ordinary;
    const foreign = { ...ref, id: "postgres" };
    await expect(driver.readFile(foreign, "/etc/passwd")).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    await driver.destroy(foreign);
    expect(docker.calls).toEqual([]);
  });

  it("reads, writes and lists files inside the container", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    expect([...(await driver.readFile(ref, "/workspace/a.bin"))]).toEqual([0, 1, 2]);
    await driver.writeFile(ref, "/workspace/b.txt", "hi");
    expect(docker.calls.at(-1)?.slice(0, 4)).toEqual(["exec", "-i", ref.id, "sh"]);
    docker.answer = (args) =>
      args.includes("sh") && !args.includes("-i")
        ? { stdout: Buffer.from("f\t2\t/workspace/b.txt\n") }
        : ordinary(args);
    expect(await driver.listFiles(ref, "/workspace")).toEqual([
      { path: "/workspace/b.txt", kind: "file", size: 2 },
    ]);
    docker.answer = (args) =>
      args.includes("sh") && !args.includes("-i") ? { code: 2 } : ordinary(args);
    await expect(driver.listFiles(ref, "/none")).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
  });

  it("snapshots to a labelled image and restores only for the same tenant", async () => {
    const driver = host();
    const ref = await driver.create(SPEC);
    const snapshot = await driver.snapshot(ref);
    expect(docker.calls.find((call) => call[0] === "commit")).toEqual(
      expect.arrayContaining(["--change", "LABEL stackra.scope=ten_1", ref.id, snapshot.id]),
    );
    await expect(driver.restore(snapshot, { ...SPEC, scopeId: "ten_2" })).rejects.toMatchObject({
      code: "sandbox_host_not_found",
    });
    expect((await driver.restore(snapshot, SPEC)).scopeId).toBe("ten_1");
    expect((await driver.expose(ref, 5173)).upstream).toBe(`http://${ref.id}:5173`);
  });
});
