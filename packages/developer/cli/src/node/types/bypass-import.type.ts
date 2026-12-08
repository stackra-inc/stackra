/**
 * Stackra file contract:
 * Purpose: `BypassImport`, one entry of the Stackra-owned list of modules app code may not import directly
 *          (`BYPASS_IMPORTS`): the module name or scope it matches, and the Stackra package or port an app uses in its
 *          place, which the finding names as the fix.
 * Boundary: type only; the list is `BYPASS_IMPORTS`, the matching is `bypassImportFindings`.
 * Runtime: node
 * Governing contract: ADR 0142 (vendors sit behind ports and drivers); ADR 0282 (decision 3: the CLI runs every check);
 *                     STA-3633 (S10: the no-bypass rule inside `stackra check`).
 */

/** A module app code reaches only through Stackra. */
export type BypassImport = {
  /**
   * What the import specifier must be to match: an exact package name (`hono`), which also matches its subpaths
   * (`hono/cors`), or a scope ending in `/` (`@aws-sdk/`), which matches every package of the scope.
   */
  readonly module: string;

  /** What the app imports instead, named in the finding (`@stackra/http routes and actions`). */
  readonly use: string;
};
