/**
 * Stackra file contract:
 * Purpose: `RequirementBlockedError`, the refusal to start or complete a requirement while requirements it depends on
 *          are not done.
 * Boundary: a refusal (409); it names the blocking ids so the UI can link to them.
 * Runtime: isomorphic
 * Governing contract: STA-3735 (dependencies).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Retryable once the blockers are done.
 *
 * @example
 * throw RequirementBlockedError.create({ requirementId: "apple_org_enrolment", blockedBy: ["duns_number"] });
 */
export class RequirementBlockedError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {
  /** The catalogue id of the requirement asked for. */
  requirementId!: string;

  /** The ids of the requirements still to finish first. */
  blockedBy!: string[];
}
