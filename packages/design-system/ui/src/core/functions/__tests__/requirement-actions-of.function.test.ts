/**
 * Stackra file contract:
 * Purpose: proves `requirementActionsOf` allows start only for an unblocked requirement not started, waiting only in
 *          progress, the check only for a started automatic one, the attest form only for an open attested one, done
 *          only once proved, and picks the main action in the order start, complete, attest, check, waiting.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0520; STA-3735.
 */
import { requirementActionsOf } from "#core/functions/requirement-actions-of.function";

type Input = Parameters<typeof requirementActionsOf>[0];

const base: Input = {
  status: "not_started",
  checkKind: "automatic",
  blockedBy: [],
  answer: null,
  lastCheck: null,
};

const passed = { passed: true, code: "ok", message: null, at: "2026-12-08T10:00:00Z" };
const failed = { ...passed, passed: false, code: "unreachable" };

describe("requirementActionsOf", () => {
  it("starts an unblocked requirement that is not started", () => {
    expect(requirementActionsOf(base)).toEqual({
      start: true,
      waiting: false,
      check: false,
      attest: false,
      complete: false,
      main: "start",
    });
  });

  it("refuses to start a blocked requirement and offers nothing else", () => {
    const actions = requirementActionsOf({ ...base, blockedBy: ["duns_number"] });
    expect(actions.start).toBe(false);
    expect(actions.main).toBeNull();
  });

  it("offers the check and waiting while an automatic one is in progress", () => {
    const actions = requirementActionsOf({ ...base, status: "in_progress", lastCheck: failed });
    expect(actions).toMatchObject({ check: true, waiting: true, complete: false, main: "check" });
  });

  it("allows done once the check passed, and makes it the main action", () => {
    const actions = requirementActionsOf({
      ...base,
      status: "waiting_on_store",
      lastCheck: passed,
    });
    expect(actions).toMatchObject({
      complete: true,
      check: true,
      waiting: false,
      main: "complete",
    });
  });

  it("offers the attest form for an open attested one, and done once answered", () => {
    const attested: Input = { ...base, checkKind: "attested", status: "in_progress" };
    expect(requirementActionsOf(attested)).toMatchObject({
      attest: true,
      check: false,
      complete: false,
      main: "attest",
    });
    expect(requirementActionsOf({ ...attested, answer: "" }).complete).toBe(false);
    expect(requirementActionsOf({ ...attested, answer: "yes" })).toMatchObject({
      complete: true,
      main: "complete",
    });
  });

  it("offers nothing on a requirement that is done", () => {
    const actions = requirementActionsOf({ ...base, status: "done", lastCheck: passed });
    expect(actions).toEqual({
      start: false,
      waiting: false,
      check: false,
      attest: false,
      complete: false,
      main: null,
    });
  });
});
