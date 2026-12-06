/**
 * Stackra file contract:
 * Purpose: unit tests of `ProcessRealtimeTokenSealDriver`: it is the `RealtimeTokenSeal` port and seals and opens
 *          nothing, so the hubs keep tokens in their own maps.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import { ProcessRealtimeTokenSealDriver } from "#core/drivers/process-realtime-token-seal.driver";

describe("ProcessRealtimeTokenSealDriver", () => {
  it("is the token seal port and seals nothing", () => {
    // read through the port, as a hub holds it: the driver itself takes no argument it would ignore
    const seal: RealtimeTokenSeal = new ProcessRealtimeTokenSealDriver();
    expect(seal).toBeInstanceOf(RealtimeTokenSeal);
    expect(
      seal.seal({
        kind: "channel",
        id: "t1",
        expiresAt: 1,
        session: { principalId: "usr_1", permissions: [] },
      }),
    ).toBeUndefined();
    expect(seal.open("anything")).toBeUndefined();
  });
});
