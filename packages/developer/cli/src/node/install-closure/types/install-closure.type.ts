/**
 * Stackra file contract:
 * Purpose: `InstallClosure`, what installing one workspace package for production brings with it: the workspace
 *          packages it reaches (with each one's `stackra.category`) and the external packages the lockfile resolves.
 * Boundary: a type only; `installClosure` builds it from the package manifests and `pnpm-lock.yaml`.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI); STA-3917 (slim the CLI).
 */

/** A package's production install closure. */
export interface InstallClosure {
  /** The workspace packages reached, the start included, by name, with their `stackra.category` (or undefined). */
  readonly workspace: ReadonlyMap<string, string | undefined>;

  /** The external packages reached, as lockfile snapshot keys (`name@version`, peers in parentheses). */
  readonly external: ReadonlySet<string>;

  /** Both counts together: what the guard measures. */
  readonly total: number;
}
