/**
 * Stackra file contract:
 * Purpose: `LoadedBundles`, what `loadBundles` answers: the page documents by path, the home page sections, the header
 *          links and the routes the bundles added, in bundle order, and the bundles that failed with why.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-08); ADR 0440 (decision 4).
 */
import type { RouteObject } from "react-router";

import type { LandingLink } from "#src/types/landing-link.type";
import type { LandingSection } from "#src/types/landing-section.type";

/** What the landing shell loaded. */
export type LoadedBundles = {
  /** The page documents by path; a later bundle's document for a path replaced an earlier one's. */
  readonly pages: Readonly<Record<string, unknown>>;
  /** The home page sections, in bundle order (`orderSections` sorts them). */
  readonly sections: readonly LandingSection[];
  /** The header links, in bundle order. */
  readonly nav: readonly LandingLink[];
  /** The routes the bundles added, in bundle order. */
  readonly routes: readonly RouteObject[];
  /** The bundles that failed, with why. */
  readonly failed: readonly { readonly url: string; readonly error: unknown }[];
};
