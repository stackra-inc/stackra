/**
 * Stackra file contract:
 * Purpose: unit tests of `egressRuntime` and `setEgressRuntime`: Node is detected (pinned runtime), a runtime set wins
 *          over the detected one until it is cleared, and Workers is detected by its user agent.
 * Boundary: test only; it resets the state it changes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 4).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EGRESS_RUNTIME_STATE } from "#core/constants/egress-runtime-state.constant";
import { egressRuntime } from "#core/functions/egress-runtime.function";
import { setEgressRuntime } from "#core/functions/set-egress-runtime.function";
import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

afterEach(() => {
  setEgressRuntime(undefined);
  EGRESS_RUNTIME_STATE.detected = undefined;
  vi.unstubAllGlobals();
});

describe(egressRuntime, () => {
  it("detects Node, once", () => {
    expect(egressRuntime().name).toBe("node");
    expect(egressRuntime()).toBe(egressRuntime());
  });

  it("uses the runtime set until it is cleared", () => {
    const fake = fakeEgressRuntime({});
    setEgressRuntime(fake);
    expect(egressRuntime()).toBe(fake);
    setEgressRuntime(undefined);
    expect(egressRuntime().name).toBe("node");
  });

  it("detects Workers by its user agent", () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    const workers = egressRuntime();
    expect(workers.name).toBe("workers");
    expect(typeof workers.resolve).toBe("function");
  });
});
