/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./testing` entry: the conformance suite and its case list are its values,
 *          and a driver that breaks the port's rules gets a mismatch per broken case instead of a crash.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15); ADR 0543 (Enforcement).
 */
import { describe, expect, it } from "@stackra/testing";

import type { SandboxSpec } from "#contracts/index";
import { MemorySandboxHostDriver } from "#core/drivers/memory-sandbox-host.driver";
import * as testing from "#testing/index";

/** A memory driver that accepts a spec with no gateway and never reports a timeout. */
class CarelessDriver extends MemorySandboxHostDriver {
  override async create(spec: SandboxSpec) {
    return super.create({ ...spec, egressProxy: spec.egressProxy || "http://egress:1" });
  }
}

describe("@stackra/sandbox/testing", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(testing).sort()).toEqual([
      "SANDBOX_HOST_CONFORMANCE_CASES",
      "runSandboxHostConformance",
    ]);
  });

  it("reports a broken rule as a mismatch, and leaves skipped cases out", async () => {
    const results = await testing.runSandboxHostConformance(new CarelessDriver(), {
      spec: (scopeId, taskId) => ({
        scopeId,
        taskId,
        actor: "a",
        image: "m",
        sizeClass: "s",
        region: "eu",
        egressProxy: "http://egress:3128",
      }),
      skip: ["host.timeout"],
    });
    expect(results.map((result) => result.id)).not.toContain("host.timeout");
    expect(results.find((result) => result.id === "host.egress-required")?.mismatches).toEqual([
      "create accepted a spec with no egress gateway",
    ]);
  });
});
