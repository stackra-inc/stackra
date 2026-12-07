/**
 * Stackra file contract:
 * Purpose: `StartupRecord`, the public data written into the shell's page for one host (ADR 0437 decision 3), by the
 *          edge, by a static surface's build or by the dev server: app, surface, scope, region, realm, preset, theme,
 *          locales, flags, the shell version, the API base and the bundle URLs.
 * Boundary: type only; nothing per user is here (plans, roles and grants come from the API after sign-in).
 * Runtime: browser
 * Governing contract: ADR 0437 (decisions 2.5 and 3); ADR 0436 (amendment of 2026-12-04, decision 4: static delivery
 *                     carries the API base in the record).
 */

/** The startup record of one page load. */
export type StartupRecord = {
  /** The app (product) key, `acme`. */
  readonly product: string;
  /** The surface, `landing`. */
  readonly surface: string;
  /** The scope id of the host's tenant; absent on a platform host. */
  readonly scope?: string;
  /** The home region the API calls go to. */
  readonly region?: string;
  /** The sign-in realm. */
  readonly realm?: string;
  /** The shell preset the surface runs (`portal`, ADR 0436 decision 10); none is the shell's default. */
  readonly preset?: string;
  /** The tenant's theme: its revision, token stylesheet, logo and favicon. */
  readonly theme?: {
    readonly revision?: number;
    readonly tokens?: string;
    readonly logo?: string;
    readonly favicon?: string;
  };
  /** The default and enabled locales. */
  readonly locales: { readonly default: string; readonly enabled: readonly string[] };
  /** Public flags, `canary`. */
  readonly flags?: Readonly<Record<string, boolean>>;
  /** The shell line and version serving the page. */
  readonly shell?: { readonly major: number; readonly version: string };
  /** The API base URL the bundles call, ending in `/`; absent when the API is the page's own origin. */
  readonly api?: string;
  /** The bundle entry URLs, loaded in order. */
  readonly bundles: readonly string[];
};
