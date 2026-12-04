/**
 * Stackra file contract:
 * Purpose: `ShellLayoutProps`, the props of the console shell's chrome: the page's startup record, the navigation links
 *          and the sign-in page the bundles registered, the tab's session, and the bundles that failed to load.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-04, decisions 3 and 7).
 */
import type { ReactNode } from "react";

import type { NavEntry } from "#src/types/nav-entry.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/** The props of `ShellLayout`. */
export type ShellLayoutProps = {
  /** The page's startup record. */
  readonly record: StartupRecord;
  /** The navigation links the bundles registered. */
  readonly nav: readonly NavEntry[];
  /** The sign-in page a bundle put in the slot, if any. */
  readonly signIn?: ReactNode | undefined;
  /** The tab's session; no token means signed out. */
  readonly session: { readonly token?: string | undefined };
  /** The bundles that failed to load. */
  readonly failed: readonly string[];
};
