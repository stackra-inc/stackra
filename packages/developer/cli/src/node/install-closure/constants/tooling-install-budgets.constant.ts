/**
 * Stackra file contract:
 * Purpose: `TOOLING_INSTALL_BUDGETS`, the install guard of the developer tools a member installs beside the CLI
 *          (STA-3931): for each package, the categories no workspace package in its production closure may have (the
 *          app runtime) and the most packages that closure may hold, counted from `pnpm-lock.yaml` by
 *          `installClosure` exactly as `CLI_INSTALL_BUDGET` counts the CLI's.
 * Boundary: data only. Raise a `packages` number only on purpose, in the change that adds the dependency, and say why
 *           in its changeset. A type a tool shares with a runtime package moves down to `@stackra/contracts`; a
 *           package one path of a tool needs becomes an optional peer loaded on that path.
 * Runtime: node
 * Governing contract: ADR 0003 (amendment of 2026-12-09: tooling never installs a runtime package); ADR 0282
 *                     (amendment of 2026-12-09: the slim CLI); STA-3917, STA-3931.
 */

/** One tool's install budget. */
interface ToolingInstallBudget {
  /** The most packages the production closure may hold. */
  readonly packages: number;
  /** The `stackra.category` values no package in the closure may have. */
  readonly forbiddenCategories: readonly string[];
}

/** The install budget of each developer tool, by package name. */
export const TOOLING_INSTALL_BUDGETS: Readonly<Record<string, ToolingInstallBudget>> =
  Object.freeze({
    /** Runway: 67 when the guard landed (6 workspace, 61 external). Before STA-3917 it also installed `@stackra/app`. */
    "@stackra/runway": Object.freeze({
      packages: 70,
      forbiddenCategories: Object.freeze(["runtime"]),
    }),
    /**
     * The Vite plugin: 193 (12 workspace, 181 external) since its Workers and React Router plugins became optional
     * peers and gen dropped seo and money (STA-3932); 395 when the guard landed; 453 with runway before STA-3931.
     */
    "@stackra/vite-plugin": Object.freeze({
      packages: 200,
      forbiddenCategories: Object.freeze(["runtime"]),
    }),
  });
