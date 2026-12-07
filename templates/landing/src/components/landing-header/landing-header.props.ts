/**
 * Stackra file contract:
 * Purpose: `LandingHeaderProps`, the props of the landing site's header: the site's name and the links the bundles
 *          registered.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-08).
 */
import type { LandingLink } from "#src/types/landing-link.type";

/** The props of `LandingHeader`. */
export type LandingHeaderProps = {
  /** The site's name: the app key until a tenant's name comes with the theme. */
  readonly title: string;
  /** The header links, in registration order; `LandingHeader` orders them. */
  readonly links: readonly LandingLink[];
  /** The accessible name of the links' navigation landmark, in the page's language. */
  readonly label: string;
};
