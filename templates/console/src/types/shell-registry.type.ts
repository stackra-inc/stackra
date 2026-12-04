/**
 * Stackra file contract:
 * Purpose: `ShellRegistry`, what a bundle's `register` export is handed when the console shell loads it: the page's
 *          startup record (read only: the API base, the locales), the signed-in session, and the calls that add routes
 *          under the shell's chrome, links to its navigation, and a page to its sign-in slot. A bundle module is
 *          `export default (shell: ShellRegistry) => void`.
 * Boundary: type only; `loadBundles` builds one per load. Panels, resources, widgets and slot fills reach the shell
 *           through `@stackra/panel` and `@stackra/navigation` (shared through the import map), not through this
 *           registry. The shell holds no identity of its own: the sign-in page is a bundle's.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, and the amendment of 2026-12-04, decisions 3 and 7); ADR 0164.
 */
import type { ReactNode } from "react";
import type { RouteObject } from "react-router";

import type { NavEntry } from "#src/types/nav-entry.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/** What a bundle registers into the shell. */
export type ShellRegistry = {
  /** The page's startup record. */
  readonly record: StartupRecord;
  /** The bearer token of the signed-in session, when there is one (in development, from the one-time code). */
  readonly session: { readonly token?: string | undefined };
  /** Adds routes under the shell's layout. */
  readonly route: (...routes: RouteObject[]) => void;
  /** Adds links to the shell's navigation. */
  readonly nav: (...entries: NavEntry[]) => void;
  /** Puts the sign-in page into the shell's slot; a later bundle's page replaces an earlier one's. */
  readonly signIn: (page: ReactNode) => void;
};
