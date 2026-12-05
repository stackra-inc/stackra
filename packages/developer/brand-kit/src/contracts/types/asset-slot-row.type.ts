/**
 * Stackra file contract:
 * Purpose: `AssetSlotRow`, one line of `stackra assets list` (and of the README slot block): the slot with the source
 *          file it reads in this repository, the file it is made into, and its state (placeholder, replaced, missing
 *          or not made by Stackra).
 * Boundary: a type in the leaf entry; plain strings, so `--json` gives agents the same row a person reads.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D7).
 */
import type { AssetFamily } from "#contracts/enums/asset-family.enum";
import type { SlotChannel } from "#contracts/enums/slot-channel.enum";
import type { SlotMake } from "#contracts/enums/slot-make.enum";
import type { SlotNeed } from "#contracts/enums/slot-need.enum";
import type { SlotState } from "#contracts/enums/slot-state.enum";

/**
 * One slot of this repository.
 *
 * @example
 * const row: AssetSlotRow = { slot: "ios.app_icon", label: "App icon (iOS)", state: SlotState.Placeholder, … };
 */
export interface AssetSlotRow {
  /** The slot id. */
  readonly slot: string;

  /** The slot's label. */
  readonly label: string;

  /** The family `brand.yaml` declares for this slot. */
  readonly family: AssetFamily;

  /** The platform that reads the slot (`iOS`, `Web`, …). */
  readonly platform: string;

  /** Binary or store. */
  readonly channel: SlotChannel;

  /** Required, recommended or optional. */
  readonly need: SlotNeed;

  /** How Stackra fills it. */
  readonly make: SlotMake;

  /** The required size and format. */
  readonly size: string;

  /** The source files it reads, repository-relative and comma-separated, or what it is made from. */
  readonly source: string;

  /** The file it is made into (repository-relative), or where Stackra looks for it. */
  readonly file: string;

  /** Placeholder, replaced, missing or not made. */
  readonly state: SlotState;

  /** What happens when it is missing or still the placeholder. */
  readonly ifMissing: string;
}
