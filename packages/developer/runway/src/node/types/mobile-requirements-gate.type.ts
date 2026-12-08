/**
 * Stackra file contract:
 * Purpose: `MobileRequirementsGate`, the Requirements Center gate of the mobile job: a function that answers which
 *          required items of one scope are not done for one store, so a white-label build under the scope's own store
 *          account waits until they are.
 * Boundary: type only (a port): runway declares the shape and the caller (the OS's scope-started mobile job) passes the
 *           implementation, which `@stackra/requirements` provides structurally. Runway does not depend on that
 *           package and never decides what is required: the catalogue and the scope's progress are its data.
 * Runtime: node
 * Governing contract: ADR 0545 (open question 3); STA-3735; ADR 0439 (decisions 7 and 8).
 */
import type { MobileMissingRequirement } from "#node/types/mobile-missing-requirement.type";

/**
 * Answers which required items of `scope` are not done for `store`; an empty list lets the build run.
 *
 * @example
 * const requirements: MobileRequirementsGate = async ({ scope, store }) =>
 *   center.missing(scope, store); // [{ id: "apple_org_enrolment", title: "Enrol the organisation with Apple" }]
 */
export type MobileRequirementsGate = (query: {
  /** The scope id the white-label build is for (`MobileVariant.scope`). */
  readonly scope: string;
  /** The store whose account is the scope's own. */
  readonly store: "app_store" | "google_play";
}) => Promise<readonly MobileMissingRequirement[]>;
