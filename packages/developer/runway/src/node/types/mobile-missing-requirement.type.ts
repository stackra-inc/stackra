/**
 * Stackra file contract:
 * Purpose: `MobileMissingRequirement`, one required Requirements Center item that is not done yet, as the gate reports it
 *          to the mobile job: the catalogue id and the English title the refusal message prints.
 * Boundary: type only; `MobileRequirementsGate` returns a list of them. `@stackra/requirements` provides the real
 *           answer structurally; runway never imports that package, so the shape is declared here as a port type.
 * Runtime: node
 * Governing contract: ADR 0545 (open question 3); STA-3735; ADR 0439 (decision 7).
 */

/** One required Requirements Center item that is not done yet. */
export type MobileMissingRequirement = {
  /** The requirement id from the catalogue, `apple_org_enrolment`. */
  readonly id: string;
  /** Its English title, for the refusal message. */
  readonly title: string;
};
