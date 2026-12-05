/**
 * Stackra file contract:
 * Purpose: `AssetSlot`, one row of the slot catalogue (`ASSET_SLOTS`): what the slot is, the platform and family it
 *          belongs to, its need and channel, its size, how Stackra fills it, the source roles it is made from, its
 *          files, and what happens when it is missing. The README block, `stackra assets list`, the doctor's Brand
 *          group, the release gate and the tests all read this one table.
 * Boundary: a type in the leaf entry; data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D7, D8, D10, D12).
 */
import type { AssetFamily } from "#contracts/enums/asset-family.enum";
import type { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { SlotChannel } from "#contracts/enums/slot-channel.enum";
import type { SlotMake } from "#contracts/enums/slot-make.enum";
import type { SlotNeed } from "#contracts/enums/slot-need.enum";
import type { SlotFile } from "#contracts/types/slot-file.type";
import type { SourceRole } from "#contracts/types/source-role.type";

/**
 * One asset slot.
 *
 * @example
 * const slot = ASSET_SLOTS.find((row) => row.id === "ios.app_icon");
 */
export interface AssetSlot {
  /** Stable id, `<platform>.<name>` in snake_case (`ios.app_icon`). */
  readonly id: string;

  /** What a person calls it (`App icon (iOS)`). */
  readonly label: string;

  /** The family `brand.yaml` `targets` names to ship it. */
  readonly family: AssetFamily;

  /** The platform (`iOS`, `Android`, `Web`, `macOS`, `Windows`, `Linux`, `GitHub`, `Email`). */
  readonly platform: string;

  /** Inside the build or a store upload. */
  readonly channel: SlotChannel;

  /** How much the platform needs it. */
  readonly need: SlotNeed;

  /** The required size and format, as a person reads it (`1024 x 1024 PNG, opaque`). */
  readonly size: string;

  /** How Stackra fills it. */
  readonly make: SlotMake;

  /** The output kind that renders it (derived slots), or files it in the asset manifest (copied slots). */
  readonly output?: BrandOutput;

  /** The sources it is made from; empty for a listed slot. */
  readonly inputs: readonly SourceRole[];

  /** Its files: under `.stackra/brand/app/` when derived or copied, repository paths when listed. */
  readonly files: readonly SlotFile[];

  /** Repository paths `stackra gen` also writes it to, because a platform reads it from git (decision D3). */
  readonly committed?: readonly string[];

  /** What happens when it is missing or still the placeholder. */
  readonly ifMissing: string;

  /** The platform page its size comes from. */
  readonly docs: string;
}
