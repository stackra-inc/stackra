/**
 * Stackra file contract:
 * Purpose: `DevSurface`, the descriptor `stackra dev` writes for an app's local run and passes to this shell's dev
 *          server (`STACKRA_DEV_SURFACE`): the app, the surface, the app root, the absolute entry file of each bundle
 *          for this surface (gen's surface bundle first, then the surface's packages), the locales, the local API, and,
 *          for a landing site, the seed page document.
 * Boundary: type only; `shellDev` reads it as data. The same shape as @stackra/cli's `DevSurface`, which writes it.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 6, and the amendment of 2026-12-04: no flags for a `stackra/*` line).
 */

/** One surface's local run. */
export type DevSurface = {
  /** The app (product) key. */
  readonly product: string;
  /** The surface key, `console`. */
  readonly surface: string;
  /** The app repository root (absolute). */
  readonly root: string;
  /** Each bundle's entry for this surface (absolute files), loaded in order. */
  readonly entries: readonly string[];
  /** The locales the page starts in; `en` when absent. */
  readonly locales?: { readonly default: string; readonly enabled: readonly string[] };
  /** A landing site's seed page document (absolute JSON file). */
  readonly document?: string;
  /** The shell preset the surface runs (`portal`). */
  readonly preset?: string;
  /** The API base URL the page calls, ending in `/`. */
  readonly api?: string;
};
