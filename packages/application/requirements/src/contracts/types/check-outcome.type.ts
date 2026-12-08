/**
 * Stackra file contract:
 * Purpose: `CheckOutcome`, the answer of one automatic check: passed or not, a machine code, and a message for the
 *          member in every locale.
 * Boundary: type only; the checkers return it, the progress stores it as its last check and the audit trail records
 *           the code. Codes are snake_case and stable (`connection_missing`, `team_is_platform`, `seller_mismatch`).
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("checks where possible").
 */
import type { LocalizedText } from "@stackra/contracts";

/**
 * A failed check says why, so the member knows what to fix.
 *
 * @example
 * const outcome: CheckOutcome = { passed: false, code: "connection_missing", message: { en: "Connect …", ar: "…" } };
 */
export type CheckOutcome = {
  /** Whether the requirement is proven done. */
  readonly passed: boolean;
  /** The stable reason code. */
  readonly code: string;
  /** What the member reads; null when the code says enough (a pass). */
  readonly message: LocalizedText | null;
};
