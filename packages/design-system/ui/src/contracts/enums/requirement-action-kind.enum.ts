/**
 * Stackra file contract:
 * Purpose: the actions a member takes on a store requirement: `start`, `attest`, `waiting` (mark it as waiting on the
 *          store), `complete`, `check` (run the automatic check) and `support` (open a support conversation). Each
 *          matches one `POST /app/requirements/:requirementId/<action>` route of `@stackra/requirements`.
 * Boundary: the values only; the parts use them to know which action is pending or failed, and to pick the failure
 *           words (`ui::requirements.failed_<action>`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735.
 */

/** The actions on a requirement. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the actions carry no labels.
export const RequirementActionKind = Object.freeze([
  "start",
  "attest",
  "waiting",
  "complete",
  "check",
  "support",
] as const);

/** One action on a requirement. */
export type RequirementActionKind = (typeof RequirementActionKind)[number];
