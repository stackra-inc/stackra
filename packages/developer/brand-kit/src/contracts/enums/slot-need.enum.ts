/**
 * Stackra file contract:
 * Purpose: `SlotNeed`, how much a platform needs one asset slot: required (the build or the store refuses without it),
 *          recommended (it works without, but looks unfinished) or optional.
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * A slot's need, as the platform's own documentation states it.
 *
 * @example
 * const mustHave = ASSET_SLOTS.filter((slot) => slot.need === SlotNeed.Required);
 */
export const SlotNeed = Enum.of({
  /** The build, the install prompt or the store refuses without it. */
  Required: "required",
  /** Works without it; the platform recommends it. */
  Recommended: "recommended",
  /** Nice to have. */
  Optional: "optional",
});

/** One of the codes above. */
export type SlotNeed = Enum.Value<typeof SlotNeed>;
