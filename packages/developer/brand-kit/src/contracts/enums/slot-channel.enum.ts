/**
 * Stackra file contract:
 * Purpose: `SlotChannel`, where an asset slot ends up: inside the app, site or repository (`binary`), or uploaded to
 *          a store listing and never shipped in the build (`store`).
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * Where a slot goes.
 *
 * @example
 * const storeArt = ASSET_SLOTS.filter((slot) => slot.channel === SlotChannel.Store);
 */
export const SlotChannel = Enum.of({
  /** Ships inside the app, the site or the repository. */
  Binary: "binary",
  /** Uploaded to a store listing (App Store Connect, Google Play, Microsoft Store); never in the build. */
  Store: "store",
});

/** One of the codes above. */
export type SlotChannel = Enum.Value<typeof SlotChannel>;
