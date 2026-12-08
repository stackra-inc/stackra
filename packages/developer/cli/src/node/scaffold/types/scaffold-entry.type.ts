/**
 * Stackra file contract:
 * Purpose: `ScaffoldEntry`, one entry a kind with its own entry set renders (a product UI package's `console`,
 *          `landing` and `native`): the template folder it adds, the one file its export names, the runtime and the
 *          `src/` folder it brings, and the dependencies it needs beyond the kind's template.
 * Boundary: type only; `UI_PACKAGE_ENTRIES` holds the values.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0436 (decision 2); ADR 0453 (decision 11).
 */

/** One entry of a kind's own entry set. */
export type ScaffoldEntry = {
  /** The template folder under `tools/scaffold/templates` the entry adds to the member. */
  readonly tpl: string;

  /** The source file the `./<entry>` export names, from the member root: `src/console.tsx`. */
  readonly source: string;

  /** The `stackra.runtimes` value the entry adds (`browser`, `react-native`). */
  readonly runtime: string;

  /** The `src/` folder of the entry's parts, which gets a `#<folder>/*` import alias (`react`, `native`). */
  readonly folder: string;

  /** Peer dependencies the entry needs (a catalog range, as the member's other peers). */
  readonly peerDependencies?: Readonly<Record<string, string>>;

  /** Dev dependencies the entry needs for its tests and typecheck. */
  readonly devDependencies?: Readonly<Record<string, string>>;
};
