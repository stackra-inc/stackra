/**
 * Stackra file contract:
 * Purpose: `LandingPageProps`, the props of the page the landing shell draws at a path no bundle route took: the
 *          document the edge wrote (with the path it was served for), the bundles' page documents and home sections,
 *          and the chrome's words.
 * Boundary: type only.
 * Runtime: browser
 * Governing contract: ADR 0440 (decisions 3 and 5); ADR 0436 (amendment of 2026-12-08).
 */
import type { LandingMessages } from "#src/types/landing-messages.type";
import type { LandingSection } from "#src/types/landing-section.type";

/** The props of `LandingPage`. */
export type LandingPageProps = {
  /** The document the edge wrote and the path the page was served for; `document` is `null` when there is none. */
  readonly edge: { readonly servedPath: string; readonly document: unknown };
  /** The bundles' page documents, by path. */
  readonly pages: Readonly<Record<string, unknown>>;
  /** The home page sections the bundles added. */
  readonly sections: readonly LandingSection[];
  /** The chrome's words in the page's language. */
  readonly messages: LandingMessages;
};
