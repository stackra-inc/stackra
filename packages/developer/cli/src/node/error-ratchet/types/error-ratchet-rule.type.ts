/**
 * Stackra file contract:
 * Purpose: `ErrorRatchetRule`, one lint rule the error ratchet counts per member: its baseline key, the oxlint rule
 *          that finds a site, and the one-line fix a finding prints.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */

/** A rule held by the error ratchet. */
export type ErrorRatchetRule = {
  /** The key in the baseline file and in findings, such as `no-raw-throw`. */
  readonly name: string;

  /** The oxlint rule that reports a site, as an oxlint config names it (`stackra/no-raw-throw`). */
  readonly oxlint: string;

  /** What to do instead, printed with a finding. */
  readonly fix: string;
};
