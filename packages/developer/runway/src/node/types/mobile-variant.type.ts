/**
 * Stackra file contract:
 * Purpose: `MobileVariant`, the per-scope data of a white-label build, as the OS event that starts it carries it: the
 *          scope it is for, the app identity that replaces the runway entry's (localised name, iOS bundle id,
 *          Android package, URL scheme, app-link hosts), and, for a build under the member's own store accounts, the
 *          member's legal entity and its store listing data (seller, copyright and the distinctness answers ADR 0545
 *          decision 6 asks for).
 * Boundary: type only; the OS builds it from the scope's brand and listing data (ADR 0439 decision 8), never from a
 *           repository. The icon and splash from the scope's theme are brand-kit's (stackra-13), not here. The
 *           listing data is the member's own record; `runMobileJob` only reads it to check ADR 0545's conditions.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 8: built from data in the OS, started by an event); ADR 0323 and R-59 (scope);
 *                     ADR 0545 (decision 6); STA-3734.
 */

/** One white-label build's data. */
export type MobileVariant = {
  /** The scope id the build is for. */
  readonly scope: string;
  /** The entitlements the scope holds, from the OS; the build needs `whiteLabel.entitlement` among them when set. */
  readonly entitlements?: readonly string[];
  /** The identity that replaces the runway entry's, key by key. */
  readonly identity: {
    readonly name?: Readonly<Record<string, string>>;
    readonly ios?: { readonly bundleId: string };
    readonly android?: { readonly package: string };
    readonly scheme?: string;
    readonly links?: readonly string[];
  };
  /** The scope's own EAS project, which replaces the entry's `eas.project`, `eas.slug` and `eas.owner` for this build. */
  readonly eas?: { readonly project: string; readonly slug?: string; readonly owner?: string };
  /** The member behind the scope: its legal entity, the seller of record of its own branded app (ADR 0545). */
  readonly member?: {
    /** The legal entity's registered name, `Acme Trading LLC`. */
    readonly legalName: string;
  };
  /** The member's store listing data, as it records it for its own branded app. */
  readonly listing?: {
    /** The seller the listing names; must be the member's legal entity. */
    readonly seller?: string;
    /** The listing's copyright line, `© 2026 Acme Trading LLC`; must name the member's legal entity. */
    readonly copyright?: string;
    /** The member's recorded answer to each distinctness question, by question id. */
    readonly distinctness?: Readonly<Record<string, string>>;
  };
};
