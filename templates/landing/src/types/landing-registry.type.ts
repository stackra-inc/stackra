/**
 * Stackra file contract:
 * Purpose: `LandingRegistry`, what a bundle's `register` export is handed when the landing shell loads it: the page's
 *          startup record (read only), and the calls that add a page document for a path, a home page section, a
 *          header link and a route of the bundle's own. A bundle module is
 *          `export default (site: LandingRegistry) => void`; a product package's `./landing` entry has the same shape.
 * Boundary: type only; `loadBundles` builds one per bundle. Blocks a document uses are registered by importing
 *           `@stackra/experience/react` (shared through the import map), not through this registry.
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 2 and 4, amendment of 2026-12-08); ADR 0440 (decisions 1 and 4).
 */
import type { RouteObject } from "react-router";

import type { LandingLink } from "#src/types/landing-link.type";
import type { LandingSection } from "#src/types/landing-section.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/** What a bundle registers into the landing shell. */
export type LandingRegistry = {
  /** The page's startup record. */
  readonly record: StartupRecord;
  /**
   * Gives the experience document drawn at `path` (`/`, `/about`). A document the edge wrote into the page wins;
   * a later bundle's document for the same path replaces an earlier one's.
   */
  readonly page: (path: string, document: unknown) => void;
  /** Adds sections to the home page, below its document. */
  readonly section: (...sections: LandingSection[]) => void;
  /** Adds links to the header. */
  readonly nav: (...links: LandingLink[]) => void;
  /** Adds routes of the bundle's own (a page that is code, not a document). */
  readonly route: (...routes: RouteObject[]) => void;
};
