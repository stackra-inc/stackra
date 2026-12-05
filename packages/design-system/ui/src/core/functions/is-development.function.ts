/**
 * Stackra file contract:
 * Purpose: `isDevelopment`, whether the bundle runs in development, for the deprecated-alias warnings (STA-3297):
 *          `process.env.NODE_ENV` is not `production`. Bundlers (Vite, Metro) replace the expression at build, so a
 *          production bundle drops the warnings.
 * Boundary: one read of the build-time mode; not configuration, so no configuration class (ADR 0173 covers runtime
 *           settings, not the bundler's mode).
 * Runtime: isomorphic
 * Governing contract: STA-3297 (a development-only warning for a deprecated prop); ADR 0303 decision 7.
 */

/**
 * True outside a production bundle.
 *
 * @returns whether development warnings should run.
 * @example
 * deprecatedAlias("SaveBar", canonical, alias, isDevelopment());
 */
export function isDevelopment(): boolean {
  // oxlint-disable-next-line stackra/no-raw-env -- reason: the bundler's build mode, replaced at build; not a runtime setting
  return process.env.NODE_ENV !== "production";
}
