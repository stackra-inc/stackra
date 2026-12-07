/**
 * Stackra file contract:
 * Purpose: `ShellManifest`, the `dist/shell.json` this shell's build writes: surface, line major, version, entry,
 *          stylesheets and the import map, every path relative to `dist/`. Runway reads it as data (`shellReleaseOf`,
 *          @stackra/runway `ShellManifest`), and a static surface's page is written from it.
 * Boundary: type only; `shellBuild` writes it.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 4); ADR 0481 (decision 2).
 */

/** A built shell's manifest. */
export type ShellManifest = {
  /** The surface the shell serves. */
  readonly surface: string;
  /** The line's major: the package major. */
  readonly line: string;
  /** The package version. */
  readonly version: string;
  /** The shell's entry module. */
  readonly entry: string;
  /** The entry's stylesheets. */
  readonly css: readonly string[];
  /** Specifier to shared module. */
  readonly importMap: { readonly imports: Readonly<Record<string, string>> };
};
