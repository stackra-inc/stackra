/**
 * Stackra file contract:
 * Purpose: unit tests of `MemorySandboxHostDriver`: it passes every case of the shared `SandboxHost` conformance suite;
 *          a sandbox carries the gateway's proxy environment; a defined command runs; output streams to `onOutput`;
 *          `ls` and `pwd` answer; an unknown command exits 127.
 * Boundary: test only; no container runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269 (fakes are real drivers); ADR 0543 (Enforcement: the conformance suite).
 */
import { describe, expect, it } from "@stackra/testing";

import type { SandboxSpec } from "#contracts/index";
import { MemorySandboxHostDriver } from "#core/drivers/memory-sandbox-host.driver";
import { runSandboxHostConformance } from "#testing/functions/run-sandbox-host-conformance.function";

/** A memory sandbox's spec. */
const spec = (scopeId: string, taskId = "task_1"): SandboxSpec => ({
  scopeId,
  taskId,
  actor: "agent_build",
  image: "memory",
  sizeClass: "small",
  region: "eu",
  egressProxy: "http://task_1:token@egress.test:3128",
});

describe(MemorySandboxHostDriver, () => {
  it("passes the SandboxHost conformance suite", async () => {
    const results = await runSandboxHostConformance(new MemorySandboxHostDriver(), { spec });
    expect(results.map((result) => result.id)).toHaveLength(11);
    expect(results.filter((result) => result.mismatches.length > 0)).toEqual([]);
  });

  it("gives a sandbox the gateway's proxy environment", async () => {
    const host = new MemorySandboxHostDriver();
    const ref = await host.create({ ...spec("ten_1"), env: { CI: "1" } });
    const { stdout } = await host.exec(ref, { command: ["env"], timeoutMs: 1000 });
    expect(stdout).toContain("CI=1\n");
    expect(stdout).toContain("HTTPS_PROXY=http://task_1:token@egress.test:3128\n");
    expect(stdout).toContain("NO_PROXY=\n");
  });

  it("runs a defined command, streams its output and answers ls, pwd and unknown commands", async () => {
    const host = new MemorySandboxHostDriver().define("pnpm", (args) => ({
      exitCode: 0,
      stdout: `pnpm ${args.join(" ")}\n`,
      stderr: "warn\n",
    }));
    const ref = await host.create(spec("ten_1"));
    const chunks: string[] = [];
    const result = await host.exec(ref, {
      command: ["pnpm", "test"],
      timeoutMs: 1000,
      onOutput: (chunk) => chunks.push(`${chunk.stream}:${chunk.text}`),
    });
    expect(result).toMatchObject({ exitCode: 0, stdout: "pnpm test\n", stderr: "warn\n" });
    expect(chunks).toEqual(["stdout:pnpm test\n", "stderr:warn\n"]);
    await host.writeFile(ref, "/workspace/src/a.ts", "x");
    expect((await host.exec(ref, { command: ["ls", "/workspace"], timeoutMs: 1000 })).stdout).toBe(
      "src\n",
    );
    expect((await host.exec(ref, { command: ["ls", "/nowhere"], timeoutMs: 1000 })).exitCode).toBe(
      2,
    );
    expect((await host.exec(ref, { command: ["pwd"], timeoutMs: 1000 })).stdout).toBe(
      "/workspace\n",
    );
    expect(await host.exec(ref, { command: ["git", "status"], timeoutMs: 1000 })).toMatchObject({
      exitCode: 127,
      stderr: "git: command not found\n",
    });
    expect(await host.listFiles(ref, "/workspace")).toEqual([
      { path: "/workspace/src", kind: "directory", size: 0 },
    ]);
  });
});
