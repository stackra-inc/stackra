/**
 * Stackra file contract:
 * Purpose: `SourceStatus`, one source role resolved in this repository: the file it reads, and whether that file is
 *          missing, a Stackra placeholder (its normalised hash is in `PLACEHOLDER_HASHES`) or the app's own.
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D4 and D6).
 */
import type { SlotState } from "#contracts/enums/slot-state.enum";
import type { SourceRole } from "#contracts/types/source-role.type";

/**
 * A resolved source role.
 *
 * @example
 * const mark: SourceStatus = { role: "mark", file: "assets/brand/mark.svg", state: SlotState.Placeholder };
 */
export interface SourceStatus {
  /** The source role that was resolved. */
  readonly role: SourceRole;

  /** The repository-relative file it reads, or `brand.yaml` for the colours; absent when nothing is declared. */
  readonly file?: string;

  /** Placeholder, replaced or missing (never `not_made`). */
  readonly state: SlotState;
}
