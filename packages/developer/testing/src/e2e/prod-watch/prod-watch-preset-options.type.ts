/**
 * Stackra file contract:
 * Purpose: `ProdWatchPresetOptions`, what a member app gives `prodWatchPreset`: where its prod specs live, the live
 *          origin, and the variants to cover (locales, devices, colour schemes; English and Arabic, desktop and phone,
 *          light and dark by default).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3695.
 */

/** A member app's production watch. */
export type ProdWatchPresetOptions = {
  /** The folder of the `.prod.test.ts` specs. */
  readonly root: string;
  /** The live origin the specs' relative URLs resolve against (`https://tanel.app`). */
  readonly baseURL: string;
  /** The locales to cover; `["en", "ar"]` by default. */
  readonly locales?: readonly string[];
  /** The devices to cover; `["desktop", "phone"]` by default. */
  readonly devices?: readonly ("desktop" | "phone")[];
  /** The colour schemes to cover; `["light", "dark"]` by default. */
  readonly colorSchemes?: readonly ("light" | "dark")[];
};
