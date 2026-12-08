/**
 * Stackra file contract:
 * Purpose: `RequirementStepLink`, the link of one guided step: the words of the link and where it goes, usually a page
 *          of Apple's or Google's own console or documentation.
 * Boundary: types only; the steps drawer draws it as an external link (a new tab on web, the system browser on
 *           native) with the external mark.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3735.
 */
import type { LocalizedText } from "#contracts/types/localized-text.type";

/** The link of a guided step. */
export interface RequirementStepLink {
  /** The link's words per locale, for example "Open App Store Connect". */
  readonly label: LocalizedText;
  /** The absolute URL the link opens. */
  readonly url: string;
}
