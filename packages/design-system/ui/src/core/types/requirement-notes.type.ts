/**
 * Stackra file contract:
 * Purpose: `RequirementNotes`, the short lines a requirement row and its drawer show under the title, already in the
 *          reader's words: the next step, what blocks it, and the usual wait.
 * Boundary: types only; `requirementNotesOf` writes them, so the web and native parts show the same lines.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */

/** A requirement's notes, each null when it does not apply. */
export interface RequirementNotes {
  /** "Next: <the next step>", or null when there is none (a requirement that is done). */
  readonly nextStep: string | null;
  /** "Needs first: <titles>", or null when nothing blocks it. */
  readonly blockedBy: string | null;
  /** "Usually takes 5 to 30 days", or null when the store gives no usual wait. */
  readonly wait: string | null;
}
