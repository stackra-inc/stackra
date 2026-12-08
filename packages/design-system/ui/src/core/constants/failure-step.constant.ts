/**
 * Stackra file contract:
 * Purpose: `FAILURE_STEP`, the one next step of each failure kind: an ended session signs in again, a plan or a
 *          connected service opens the settings, a conflict reloads, the network, a service that is down, too many
 *          tries and a server failure try again, and a rule broken, a permission refused or a record not found offer
 *          nothing (`none`), since there is nothing the person can do.
 * Boundary: data only; internal, read by `failureOf`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3746 (one error list, owner approval 2026-12-08).
 */
import type { FailureKind } from "#contracts/enums/failure-kind.enum";
import type { FailureStep } from "#contracts/enums/failure-step.enum";

/** The next step of each failure kind. */
export const FAILURE_STEP = Object.freeze({
  validation: "none",
  permission: "none",
  entitlement: "settings",
  expired: "sign-in",
  "not-found": "none",
  conflict: "reload",
  "rate-limited": "retry",
  network: "retry",
  unavailable: "retry",
  integration: "settings",
  server: "retry",
} as const satisfies Record<FailureKind, FailureStep>);
