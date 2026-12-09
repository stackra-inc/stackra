/**
 * Stackra file contract:
 * Purpose: the props every runtime's `AssistantMarker` takes: the AI-made marker on content the assistant made, or on a field the assistant filled
 *          that still needs the person's check.
 * Boundary: types only; the words default to the `ui` catalogue.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system).
 */
/** Props shared by the web and native `AssistantMarker`. */
export interface AssistantMarkerContractProps {
  /** True for a field the assistant filled that the person has not checked yet ("Filled by AI, check it"). */
  readonly needsReview?: boolean | undefined;
  /** The words; default "Made with AI", or the review words. */
  readonly label?: string | undefined;
}
