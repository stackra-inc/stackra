/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: the guard, the runtimes, the floor and the host matcher are
 *          exported, nothing else is (the runtime state and the URL host helper are not), and the public types resolve.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0294 (decision 15); ADR 0546.
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as egress from "#core/index";
import type { EgressFetchInit, EgressPolicy, EgressRuntime } from "#core/index";

describe("@stackra/egress", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(egress).sort()).toEqual([
      "EgressRefusalReason",
      "EgressRefusedError",
      "assertEgress",
      "checkEgressUrl",
      "dohResolver",
      "egressFetch",
      "egressRuntime",
      "egressTransport",
      "fetchEgressRuntime",
      "isFloorHost",
      "matchesHost",
      "nodeEgressRuntime",
      "setEgressRuntime",
    ]);
    expect("EGRESS_RUNTIME_STATE" in egress).toBe(false);
    expect("hostOf" in egress).toBe(false);
  });

  it("resolves its public types", () => {
    expectTypeOf<EgressPolicy>().toHaveProperty("maxRedirects").toEqualTypeOf<number | undefined>();
    expectTypeOf<EgressFetchInit>()
      .toHaveProperty("egress")
      .toEqualTypeOf<EgressPolicy | undefined>();
    expectTypeOf<EgressRuntime>().toHaveProperty("name").toEqualTypeOf<string>();
    expectTypeOf(egress.egressTransport).returns.toEqualTypeOf<
      (request: Request) => Promise<Response>
    >();
  });
});
