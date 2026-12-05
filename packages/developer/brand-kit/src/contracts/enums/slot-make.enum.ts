/**
 * Stackra file contract:
 * Purpose: `SlotMake`, how Stackra fills an asset slot: rendered from the brand sources, copied as given, left to the
 *          platform, listed only (store art and screenshots, decision D8), or listed until a later release makes it
 *          (tray icons and installer art, decision D10).
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D8, D10 and D12); ADR 0231.
 */
import { Enum } from "@stackra/contracts";

/**
 * How a slot is filled.
 *
 * @example
 * const made = ASSET_SLOTS.filter((slot) => slot.make === SlotMake.Derived);
 */
export const SlotMake = Enum.of({
  /** Rendered by `stackra assets sync` from `brand.yaml` and the files it names. */
  Derived: "derived",
  /** Copied byte for byte from the source it names; never generated (the iOS layered icon, decision D12). */
  Copied: "copied",
  /** Made by the operating system when the app ships none (the iOS tinted icon). */
  System: "system",
  /** Listed with its size and folder, never generated: store screenshots and marketing art (decision D8). */
  Listed: "listed",
  /** Listed now, generated in a later release (desktop tray icons and installer art, decision D10). */
  Later: "later",
});

/** One of the codes above. */
export type SlotMake = Enum.Value<typeof SlotMake>;
