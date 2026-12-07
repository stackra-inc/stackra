/**
 * Stackra file contract:
 * Purpose: `LandingMessages`, the words of the landing shell's own chrome in one language.
 * Boundary: type only; `LANDING_MESSAGES` holds one per language.
 * Runtime: browser
 * Governing contract: ADR 0268 (R15); ADR 0080.
 */

/** The chrome's words in one language. */
export type LandingMessages = {
  /** The accessible name of the header's navigation. */
  readonly navigation: string;
  /** The title of the notice for a bundle that did not load. */
  readonly failedTitle: string;
  /** The title shown at a path with nothing to draw. */
  readonly notFoundTitle: string;
  /** The line under it. */
  readonly notFoundDescription: string;
  /** The home page link's label on the not-found page. */
  readonly home: string;
};
