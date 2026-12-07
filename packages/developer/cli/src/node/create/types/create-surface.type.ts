/**
 * Stackra file contract:
 * Purpose: `CreateSurface`, one surface `stackra create --surfaces` can turn on: where its entry goes in the root
 *          runway (`surfaces.<key>` for a web surface, `mobile.<key>` for a mobile app), the entry's defaults, the
 *          Stackra line package the app installs to serve it locally, and the starter paths it brings along.
 * Boundary: type only; `CREATE_SURFACES` holds the values and `applySurfaces` writes them.
 * Runtime: node
 * Governing contract: ADR 0441 (decision 3: root runway `surfaces` and `mobile`); ADR 0515 (decision 2: the console
 *                     is a surface on a line); ADR 0436 (decision 10: portals are console presets); ADR 0439 (one
 *                     mobile template line per major); STA-3662.
 */

/** One surface `stackra create` offers. */
export type CreateSurface = {
  /** The name `--surfaces` takes and the question lists (`console`, `admin`, `mobile`). */
  readonly name: string;

  /** One line for the question's hint and `--help`. */
  readonly hint: string;

  /** The root runway block the entry goes in: `surfaces` (a web surface) or `mobile` (a mobile app). */
  readonly block: "surfaces" | "mobile";

  /** The entry's key in that block (`console`, `admin`, `app`). */
  readonly key: string;

  /**
   * The entry written when the starter's runway has none. For a mobile app the identity (`identity`: name, iOS and
   * Android ids, scheme) is added from the app's name and key, since only the app knows them.
   */
  readonly entry: Readonly<Record<string, unknown>>;

  /**
   * The Stackra line package the app installs as a dev dependency so `stackra dev` can serve the surface from the
   * installed line (ADR 0436 amendment of 2026-12-04, decision 6), or undefined when Runway checks the line out at
   * build time instead (a mobile template).
   */
  readonly linePackage?: string;

  /**
   * The starter paths (POSIX globs) the app also takes from the starter when it chooses this surface and its profile
   * left them out: the mobile app's icon and splash folder and its per-locale store listing.
   */
  readonly include?: readonly string[];
};
