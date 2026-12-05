/**
 * Stackra file contract:
 * Purpose: `SlotState`, what `stackra assets list` says about one slot of this repository: still the Stackra
 *          placeholder, replaced with the app's own art, missing, or made by someone else (the platform, the store
 *          upload, a later release).
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * One slot's state.
 *
 * @example
 * const left = rows.filter((row) => row.state === SlotState.Placeholder);
 */
export const SlotState = Enum.of({
  /** Made from, or copied from, a Stackra placeholder: replace the source before a production release. */
  Placeholder: "placeholder",
  /** Made from the app's own source. */
  Replaced: "replaced",
  /** Its source or its file is not there. */
  Missing: "missing",
  /** Not made by Stackra (the platform, a store upload or a later release makes it). */
  NotMade: "not_made",
});

/** One of the codes above. */
export type SlotState = Enum.Value<typeof SlotState>;
