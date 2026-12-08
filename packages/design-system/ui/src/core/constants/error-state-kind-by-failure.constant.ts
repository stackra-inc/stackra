/**
 * Stackra file contract:
 * Purpose: `ERROR_STATE_KIND_BY_FAILURE`, the ErrorState screen each failure kind is drawn as when its words are the
 *          error list's: an ended session is `unauthenticated`, a refusal of permission or of the plan is `forbidden`,
 *          a missing record is `not-found`, and everything else is `unexpected`. The screen picks the icon.
 * Boundary: data only; internal, read by the web and native ErrorState by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0313 (decision 6); STA-3746 (one error list).
 */
import type { ErrorStateKind } from "#contracts/enums/error-state-kind.enum";
import type { FailureKind } from "#contracts/enums/failure-kind.enum";

/** The ErrorState kind of each failure kind. */
export const ERROR_STATE_KIND_BY_FAILURE = Object.freeze({
  validation: "unexpected",
  permission: "forbidden",
  entitlement: "forbidden",
  expired: "unauthenticated",
  "not-found": "not-found",
  conflict: "unexpected",
  "rate-limited": "unexpected",
  network: "unexpected",
  unavailable: "unexpected",
  integration: "unexpected",
  server: "unexpected",
} as const satisfies Record<FailureKind, ErrorStateKind>);
