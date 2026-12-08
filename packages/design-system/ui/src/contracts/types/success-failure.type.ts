/**
 * Stackra file contract:
 * Purpose: `SuccessFailure`, one thing a finished step could not do, with its reason, so failures stay on screen.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08:
 *          failures stay on screen with their reasons).
 */
import type { ReactNode } from "react";

/** One failure of a finished step. */
export interface SuccessFailure {
  /** A key unique in the list, such as the row number or the record id. */
  readonly id: string;
  /** What failed, such as "Row 14" or the record's name. */
  readonly label: ReactNode;
  /** Why it failed, in words the person can act on, such as "The email is already in use". */
  readonly reason: ReactNode;
}
