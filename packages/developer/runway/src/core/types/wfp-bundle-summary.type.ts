/**
 * Stackra file contract:
 * Purpose: `WfpBundleSummary`, what `CloudflareWfpProviderDriver.bundle` built: the bundle folder (relative to the
 *          repository root, holding the entry, the facts, the build config and wrangler's `dist/`), the script name the
 *          settings render (`$NAME` where an id is unset), the main module, every module's name, the bundled services
 *          and the secret bindings the upload must carry. `stackra runway wfp:bundle` prints it as its `--json` data.
 * Boundary: a type only. Names, never a value: no id, no token and no secret text.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0173; STA-3622.
 */

/** One built bundle. */
export interface WfpBundleSummary {
  /** The bundle folder, relative to the repository root (`services/billing/.stackra/bundle`). */
  readonly folder: string;

  /** The script name in the dispatch namespace (`acme-shop-42-production`), `$NAME` where an id is unset. */
  readonly script: string;

  /** The main module's name in `dist/` (`worker.js`). */
  readonly main: string;

  /** Every module's name in `dist/`, in code-point order. */
  readonly modules: readonly string[];

  /** The bundled services' member keys, in bundle order. */
  readonly members: readonly string[];

  /** The secret bindings the upload must carry as `secret_text`, sorted. */
  readonly secrets: readonly string[];
}
