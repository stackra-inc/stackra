/**
 * Stackra file contract:
 * Purpose: `ClientError`, what a generated-client call rejects with: a refusal decoded from the producer's problem
 *          details (or older envelope), or a `TransportError` when no answer could be read. `refusalKey` is the
 *          declared message key of a refusal ref; `problem` the decoded problem details.
 * Boundary: a type only. A call never rejects with a raw `Response`, a status code or a zod error; an invalid input is
 *           an `InputInvalidError` refusal with field errors.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0260 (decision 4).
 */
import type { ProblemDetails, Refusal } from "@stackra/errors";
import type { I18nKey } from "@stackra/i18n";

/** A refusal, with the translated message key when the refusal's ref declares one. */
export type ClientError = Refusal & {
  /** The refusal ref's message key (`inventory::errors.insufficient_stock.message`), when it declares one. */
  readonly refusalKey?: I18nKey;

  /**
   * The producer's problem details, on a refusal decoded from an answer: the docs link of the code (`type`), the
   * kind's `title`, the `status` and the `correlationId` support asks for (STA-3952). Absent on a local refusal.
   */
  readonly problem?: ProblemDetails;
};
