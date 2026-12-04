/**
 * Stackra file contract:
 * Purpose: `LoadedBundles`, what `loadBundles` answers: the routes and navigation entries the bundles added, in bundle
 *          order, the sign-in page the last bundle that filled the slot gave, and the bundles that failed with why.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, and the amendment of 2026-12-04: navigation and the sign-in slot).
 */
import type { ReactNode } from "react";
import type { RouteObject } from "react-router";

import type { NavEntry } from "#src/types/nav-entry.type";

/** What the shell loaded. */
export type LoadedBundles = {
  /** The routes the bundles added, in bundle order. */
  readonly routes: readonly RouteObject[];
  /** The navigation entries the bundles added, in bundle order. */
  readonly nav: readonly NavEntry[];
  /** The sign-in page a bundle put in the slot; none when no bundle did. */
  readonly signIn?: ReactNode | undefined;
  /** The bundles that failed, with why. */
  readonly failed: readonly { readonly url: string; readonly error: unknown }[];
};
