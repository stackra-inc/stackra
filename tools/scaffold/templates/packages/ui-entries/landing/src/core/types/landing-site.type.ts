/**
 * Stackra file contract:
 * Purpose: `LandingSite`, the parts of the landing line's `LandingRegistry` (`stackra/landing@0`) this package's
 *          `./landing` entry uses: the startup record's locales, and the calls that add a home page section and a
 *          header link.
 * Boundary: type only, structural: the line hands its full registry (which also takes pages and routes), and this
 *           package names only what it calls, so it needs no dependency on the line.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 2 and 4, amendment of 2026-12-08); ADR 0440 (decision 4).
 */
import type { ReactNode } from "react";

/** What this package registers into the landing site. */
export type LandingSite = {
  /** The page's startup record: its default locale names the language links are written in. */
  readonly record: { readonly locales: { readonly default: string } };
  /** Adds sections to the home page, below its document. */
  readonly section: (
    ...sections: { readonly key: string; readonly order?: number; readonly element: ReactNode }[]
  ) => void;
  /** Adds links to the header. */
  readonly nav: (
    ...links: { readonly label: string; readonly href: string; readonly order?: number }[]
  ) => void;
};
