/**
 * Stackra file contract:
 * Purpose: `CutoverChecklistItem`, one line of the after-cutover checklist: a step to do, or a URL to change from the
 *          old host to the new one, with where to change it.
 * Boundary: type only; URLs and names, never a secret.
 * Runtime: isomorphic
 * Governing contract: STA-3688.
 */

/** One checklist line. */
export type CutoverChecklistItem = {
  /** When it is done: before the flip (prep), the URL changes, or after the flip (checks). */
  readonly phase: "before" | "change" | "after";
  /** What it is (`google sign-in callback`, `billing.stripe webhook`). */
  readonly subject: string;
  /** The URL on the old host, for a change. */
  readonly oldUrl?: string | undefined;
  /** The same URL on the new host, for a change. */
  readonly newUrl?: string | undefined;
  /** Where to change it, or what to do. */
  readonly where: string;
};
