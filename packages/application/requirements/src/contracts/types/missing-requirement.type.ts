/**
 * Stackra file contract:
 * Purpose: `MissingRequirement`, one required Requirements Center item that is not done yet, as the publishing gate
 *          reports it to the mobile job.
 * Boundary: type only; the same shape as runway's `MobileMissingRequirement`, so `requirementsGateOf` is a runway
 *           `MobileRequirementsGate` without this package depending on runway (or runway on it).
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (owner answer 3); STA-3734; STA-3735 ("publishing gate").
 */

/**
 * The id the refusal names and its English title.
 *
 * @example
 * const missing: MissingRequirement = { id: "apple_org_enrolment", title: "Apple Developer Program enrolment" };
 */
export type MissingRequirement = {
  /** The requirement id from the catalogue. */
  readonly id: string;
  /** Its English title, for the refusal message. */
  readonly title: string;
};
