/**
 * Stackra file contract:
 * Purpose: unit tests of `NoneSandboxHostDriver`: every `SandboxHost` call refuses with `sandbox_host_unavailable`,
 *          naming the operation.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 3 and 9).
 */
import { describe, expect, it } from "@stackra/testing";

import { NoneSandboxHostDriver } from "#core/drivers/none-sandbox-host.driver";
import { SandboxHostUnavailableError } from "#core/errors/sandbox-host-unavailable.error";

describe(NoneSandboxHostDriver, () => {
  it("refuses every operation, naming it", async () => {
    const host = new NoneSandboxHostDriver();
    const calls: [string, () => Promise<unknown>][] = [
      ["create", () => host.create()],
      ["exec", () => host.exec()],
      ["readFile", () => host.readFile()],
      ["writeFile", () => host.writeFile()],
      ["listFiles", () => host.listFiles()],
      ["expose", () => host.expose()],
      ["snapshot", () => host.snapshot()],
      ["restore", () => host.restore()],
      ["destroy", () => host.destroy()],
    ];
    for (const [operation, call] of calls) {
      const refusal = await call().catch((error: unknown) => error);
      expect(refusal).toBeInstanceOf(SandboxHostUnavailableError);
      expect(refusal).toMatchObject({ code: "sandbox_host_unavailable", operation });
    }
  });
});
