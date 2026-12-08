/**
 * Stackra file contract:
 * Purpose: unit tests of the publishing gate and tenant isolation of the Requirements Center's services: the gate
 *          answers the required items of the asked scope and store, reading that scope's rows only; `requirementsGateOf`
 *          adapts it to runway's mobile job; a member call in scope B reads none of scope A's progress, history or
 *          staff-queue rows, and its own changes never touch A's.
 * Boundary: test only; the real services over the in-memory harness, whose per-scope rows stand in for row-level
 *           security (the policies themselves are proven on Postgres by `requirements-isolation.int.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0545 (owner answer 3); STA-3734; STA-3735; `.agents/rules/tenancy.md` (point 7).
 */
import { beforeEach, describe, expect, it } from "@stackra/testing";

import {
  requirementsHarness,
  SCOPE_A,
  SCOPE_B,
} from "#node/__tests__/fixtures/requirements-harness.fixture";
import { requirementsGateOf } from "#node/functions/requirements-gate-of.function";

describe("the publishing gate and tenant isolation", () => {
  let h: ReturnType<typeof requirementsHarness>;

  beforeEach(() => {
    h = requirementsHarness();
  });

  it("answers the asked scope's missing items for one store, whatever scope the caller is in", async () => {
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.complete("duns_number", h.call());
    h.as(SCOPE_B);
    const missingA = await h.gate.missing(SCOPE_A, "app_store");
    const missingB = await h.gate.missing(SCOPE_B, "app_store");
    expect(missingA.map((item) => item.id)).not.toContain("duns_number");
    expect(missingB.map((item) => item.id)).toContain("duns_number");
    expect(missingA[0]).toEqual({
      id: "apple_org_enrolment",
      title: "Apple Developer Program, as an organisation",
    });
  });

  it("adapts to runway's MobileRequirementsGate shape", async () => {
    const gate = requirementsGateOf(h.gate);
    const missing = await gate({ scope: SCOPE_A, store: "google_play" });
    expect(missing.map((item) => item.id)).toContain("google_org_verification");
    expect(missing.map((item) => item.id)).not.toContain("first_submission");
  });

  it("keeps scope B off scope A's progress, history and queue", async () => {
    await h.center.attest("duns_number", "123456789", h.call());
    await h.center.contactSupport("duns_number", "Help", h.call());
    h.as(SCOPE_B);
    expect(await h.states.snapshots()).toEqual([]);
    expect(await h.states.history("duns_number")).toEqual([]);
    expect(await h.cases.queue(null)).toEqual([]);
    // B's own start writes B's row and leaves A's answer alone
    await h.center.start("duns_number", h.call());
    expect(h.rowsIn(SCOPE_B).map((state) => [state.requirementId, state.status])).toEqual([
      ["duns_number", "in_progress"],
    ]);
    expect(h.rowsIn(SCOPE_A)[0]?.answer).toBe("123456789");
    // the platform call reads the queue
    h.as(undefined);
    expect((await h.cases.queue(null)).map((entry) => entry.scopeId)).toEqual([SCOPE_A]);
  });
});
