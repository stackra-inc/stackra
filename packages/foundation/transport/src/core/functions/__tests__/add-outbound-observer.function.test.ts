/**
 * Stackra file contract:
 * Purpose: unit tests of `addOutboundObserver`: a registered observer is in the set `outboundFetch` reports to, the
 *          same function registered twice is held once, and the returned remover takes it out.
 * Boundary: test only; reads the internal observer set directly.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, decision O5, STA-3923).
 */
import { describe, expect, it } from "@stackra/testing";

import { OUTBOUND_OBSERVERS } from "#core/constants/outbound-observers.constant";
import { addOutboundObserver } from "#core/functions/add-outbound-observer.function";

/** An observer that does nothing; only its identity matters here. */
const observer = (): void => undefined;

describe("addOutboundObserver", () => {
  it("registers an observer once and removes it again", () => {
    const stop = addOutboundObserver(observer);
    addOutboundObserver(observer);
    expect([...OUTBOUND_OBSERVERS].filter((entry) => entry === observer)).toHaveLength(1);
    stop();
    expect(OUTBOUND_OBSERVERS.has(observer)).toBe(false);
  });
});
