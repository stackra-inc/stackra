/**
 * Stackra file contract:
 * Purpose: unit tests of `resolvesToFloor`: an IP literal is checked as it is; a name that resolves to loopback is on
 *          the floor; a name that does not resolve is refused as floor.
 * Boundary: test only; resolves `localhost` and a name under the reserved `.invalid` domain, so no network is needed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4: the floor).
 */
import { describe, expect, it } from "@stackra/testing";

import { resolvesToFloor } from "#node/functions/resolves-to-floor.function";

describe(resolvesToFloor, () => {
  it("checks literals as they are", async () => {
    expect(await resolvesToFloor("10.0.0.1", [])).toEqual({ floor: true });
    expect(await resolvesToFloor("8.8.8.8", [])).toEqual({ floor: false, address: "8.8.8.8" });
  });

  it("puts a name that resolves to a floor address, or not at all, on the floor", async () => {
    expect(await resolvesToFloor("localhost", [])).toEqual({ floor: true });
    expect(await resolvesToFloor("no-such-host.invalid", [])).toEqual({ floor: true });
  });
});
