/**
 * Stackra file contract:
 * Purpose: `LandingLink`, one link of the landing site's header as a bundle registers it: the label, already in the
 *          page's language, the path or URL it opens, and the order it sits in.
 * Boundary: type only; `loadBundles` collects them, `LandingHeader` draws them.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2: a product ships packages, not apps); ADR 0440 (decision 4).
 */

/** One header link. */
export type LandingLink = {
  /** The text of the link, already in the page's language. */
  readonly label: string;
  /** A path on this site (`/pricing`) or an absolute URL (`https://console.acme.example/`). */
  readonly href: string;
  /** The order in the header; lower first, then by label. */
  readonly order?: number | undefined;
};
