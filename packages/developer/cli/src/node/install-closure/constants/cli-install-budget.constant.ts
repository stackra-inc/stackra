/**
 * Stackra file contract:
 * Purpose: `CLI_INSTALL_BUDGET`, the guard on what installing `@stackra/cli` brings (STA-3917): no workspace package of
 *          a forbidden category (the app runtime and its peers) and no more than `packages` packages in the
 *          production closure, counted from `pnpm-lock.yaml` by `installClosure` (every platform's optional binaries
 *          included, so the number is the same on every machine).
 * Boundary: data only. Raise `packages` only on purpose, in the same change that adds the dependency, and say why in
 *           the changeset; a runtime package the CLI needs at run time is loaded from the member instead
 *           (`importMemberDatabase`), never added as a dependency.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI; amendment of 2026-12-09: the slim CLI); STA-3917.
 */

/** The CLI's install budget. */
export const CLI_INSTALL_BUDGET = Object.freeze({
  /**
   * The most packages the production closure may hold: 214 since gen dropped `@stackra/seo` and `@stackra/money`
   * (STA-3932, STA-3967); 244 when the guard landed, 450 before STA-3917.
   */
  packages: 220,
  /** The `stackra.category` values no package in the closure may have. */
  forbiddenCategories: Object.freeze(["runtime"]),
} as const);
