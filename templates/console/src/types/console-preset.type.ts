/**
 * Stackra file contract:
 * Purpose: `ConsolePreset`, what a preset of the console shell decides: the sign-in realm the page signs people into
 *          and the chrome it draws around the app's routes.
 * Boundary: type only; `CONSOLE_PRESETS` lists them, `presetOf` picks one.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 10: portals are console presets with their own realm).
 */

/** One console preset. */
export type ConsolePreset = {
  /** The sign-in realm; a portal's people are not the tenant's staff. */
  readonly realm: string;
  /** `full`: the header and navigation around the page; `minimal`: the page alone, for people outside the staff. */
  readonly chrome: "full" | "minimal";
};
