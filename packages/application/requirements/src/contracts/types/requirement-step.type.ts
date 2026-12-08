/**
 * Stackra file contract:
 * Purpose: `RequirementStep`, one guided step of a requirement: what to do, in words, and the store page to do it on.
 * Boundary: type only; the catalogue lists a requirement's steps in order, and the steps drawer numbers them.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("each requirement has step-by-step instructions, links to the store pages").
 */
import type { LocalizedText } from "@stackra/contracts";

/**
 * A step with an optional link.
 *
 * @example
 * const step: RequirementStep = {
 *   title: { en: "Request the number", ar: "اطلب الرقم" },
 *   body: { en: "Use Apple's D-U-N-S lookup …", ar: "…" },
 *   link: { label: { en: "Open the lookup", ar: "افتح صفحة البحث" }, url: "https://developer.apple.com/enroll/duns-lookup/" },
 * };
 */
export type RequirementStep = {
  /** The step in a few words. */
  readonly title: LocalizedText;
  /** What to do, in full sentences. */
  readonly body: LocalizedText;
  /** The store or provider page the step happens on; null when the step needs no page. */
  readonly link: { readonly label: LocalizedText; readonly url: string } | null;
};
