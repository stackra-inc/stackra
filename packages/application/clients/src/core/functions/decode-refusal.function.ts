/**
 * Stackra file contract:
 * Purpose: `decodeRefusal`, turns a producer's problem details (as `fromProblem` read them: the ADR 0140 envelope
 *          plus the RFC 9457 members) into a refusal of this client: an instance of the loaded refusal ref with the
 *          problem's code (the one of the action's module first), else a `ServerRefusalError`; the refusal keeps the
 *          problem as its non-enumerable `problem` (docs link, title, status, correlation id).
 * Boundary: internal to the client runtime; not exported from an entry. The envelope is untrusted data: a detail whose
 *           name a refusal already uses (`code`, `kind`, `message`) is dropped rather than allowed to shadow it. The
 *           decoded refusal reports the envelope's kind and `retryable`.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0232 (codes; amendment of 2026-12-09: problem details).
 */
import type { ErrorEnvelope, ProblemDetails } from "@stackra/errors";

import { DECODED_ENVELOPE } from "#core/constants/decoded-envelope.constant";
import { REFUSAL_REFS } from "#core/constants/refusal-refs.constant";
import { ServerRefusalError } from "#core/errors/server-refusal.error";
import type { ClientError } from "#core/types/client-error.type";

/**
 * The refusal `envelope` (problem details, or a bare ADR 0140 envelope) describes.
 *
 * @example
 * throw decodeRefusal({ ...fromProblem(body, { status: 404 })!, action: "catalogue.variant.get_by_barcode@1" });
 */
export function decodeRefusal(envelope: ErrorEnvelope | ProblemDetails): ClientError {
  const module = envelope.action?.split(".")[0];
  const candidates = REFUSAL_REFS.get(envelope.code) ?? [];
  // Every ref class is concrete at run time; its type is abstract only so gen's subclass stays the one to construct.
  const Type = (candidates.find((ref) => ref.qualifiedCode === `${module}.${envelope.code}`) ??
    candidates[0] ??
    ServerRefusalError) as new () => ClientError;
  const refusal = new Type();
  const inherited = Object.getPrototypeOf(refusal) as object;
  for (const [name, value] of Object.entries(envelope.details ?? {}))
    if (!(name in inherited))
      Object.defineProperty(refusal, name, { value, enumerable: true, configurable: true });
  if (envelope.fieldErrors !== undefined)
    Object.defineProperty(refusal, "fieldErrors", {
      value: Object.freeze({ ...envelope.fieldErrors }),
    });
  Object.defineProperty(refusal, DECODED_ENVELOPE, { value: envelope });
  // The problem as sent: the docs link (`type`), title, status and correlation id a caller shows or reports. A bare
  // envelope (a test, a stored refusal) has no problem members, so the refusal has no `problem`.
  if ("type" in envelope) Object.defineProperty(refusal, "problem", { value: envelope });
  return refusal;
}
