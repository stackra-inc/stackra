/**
 * Stackra file contract:
 * Purpose: `ScaffoldTargets`, the build targets an app kind of `stackra new` takes with `--targets`: the ones it may
 *          name, the ones its template already lists and the ones it cannot do without.
 * Boundary: type only; `SCAFFOLD_KINDS` holds the values and `parseTargets` reads them.
 * Runtime: node
 * Governing contract: ADR 0249 (decision 1: `--targets web,pwa,desktop`); ADR 0295 (decision 2: `targets`); STA-3664.
 */

/** The build targets a kind takes with `--targets`. */
export type ScaffoldTargets = {
  /** The targets `--targets` may name, in the order they are written to `stackra.config.ts`. */
  readonly allowed: readonly string[];

  /** The targets a kind's template already lists, kept when `--targets` is absent. */
  readonly default: readonly string[];

  /** The targets the kind's template cannot do without (an Electron main process needs `desktop`). */
  readonly required?: readonly string[];
};
