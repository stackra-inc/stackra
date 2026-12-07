/**
 * Stackra file contract:
 * Purpose: `LandingSection`, one section a bundle adds to the home page below the page's document: a key unique on
 *          the site, the order it sits in, and what it draws.
 * Boundary: type only; `loadBundles` collects them, `LandingPage` draws them on the home page (`/`) only.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 2); ADR 0440 (decision 4: product blocks render in the browser).
 */
import type { ReactNode } from "react";

/** One home page section. */
export type LandingSection = {
  /** The section's key, unique on the site: `<package>:<section>`, such as `acme:pricing`. */
  readonly key: string;
  /** The order on the page; lower first, then by key. */
  readonly order?: number | undefined;
  /** What the section draws. */
  readonly element: ReactNode;
};
