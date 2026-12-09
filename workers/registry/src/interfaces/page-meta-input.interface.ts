/**
 * Stackra file contract:
 * Purpose: `PageMetaInput`, what one registry browser page's share and search head says (`pageMeta`, STA-3788): its
 *          locale, composed title, own description, path, the registry host and the response status.
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0301; ADR 0453; STA-3788.
 */
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/** What one page's head says. */
export interface PageMetaInput {
  readonly locale: BrowseLocale;
  /** The page title, already composed (`name · Figentra Registry`). */
  readonly title: string;
  /** The page's own description; the registry tagline when absent. */
  readonly description?: string | null | undefined;
  /** The page's path without a locale prefix. */
  readonly path: string;
  /** The registry's public host (REGISTRY_HOST). */
  readonly host: string;
  /** The response status; 400 or more keeps the page out of search. */
  readonly status: number;
}
