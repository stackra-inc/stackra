/**
 * Stackra file contract:
 * Purpose: `LandingLayoutProps`, the props of the landing shell's chrome: the page's startup record, the header links
 *          the bundles registered, the bundles that failed to load, and the chrome's words.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-08).
 */
import type { LandingLink } from "#src/types/landing-link.type";
import type { LandingMessages } from "#src/types/landing-messages.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/** The props of `LandingLayout`. */
export type LandingLayoutProps = {
  /** The page's startup record. */
  readonly record: StartupRecord;
  /** The header links the bundles registered. */
  readonly nav: readonly LandingLink[];
  /** The bundles that failed to load. */
  readonly failed: readonly string[];
  /** The chrome's words in the page's language. */
  readonly messages: LandingMessages;
};
