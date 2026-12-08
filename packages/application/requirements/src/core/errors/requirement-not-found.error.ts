/**
 * Stackra file contract:
 * Purpose: `RequirementNotFoundError`, the refusal when an id names no requirement of the scope's resolved catalogue
 *          (a typo, or one the dashboard settings switched off).
 * Boundary: a refusal; the action pipeline maps it to 404. It carries the id only.
 * Runtime: isomorphic
 * Governing contract: ADR 0098 (refusals); STA-3735.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Not retryable: the catalogue decides which ids exist.
 *
 * @example
 * throw RequirementNotFoundError.create({ requirementId: "duns_numbr" });
 */
export class RequirementNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {
  /** The id asked for. */
  requirementId!: string;
}
