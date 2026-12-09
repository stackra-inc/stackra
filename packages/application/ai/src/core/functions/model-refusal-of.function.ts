/**
 * Stackra file contract:
 * Purpose: `modelRefusalOf(error)`, the `ModelRefusal` a failed model call maps to: an AI SDK `APICallError` (as
 *          thrown, or as the last error of the `RetryError` the SDK throws once its retries are spent) with no status
 *          (unreachable, timed out, an error part of the answer), 408, 409, 429 or a 5xx status is
 *          `provider_unavailable`; any other status is `provider_refused`; anything else is not a provider's refusal.
 * Boundary: pure; reads the error's status only, never its message, body or request values.
 * Runtime: isomorphic
 * Governing contract: ADR 0100 (decision 9: runs hold codes); ADR 0156 (decision 2: provider drivers); STA-3962.
 */
import { APICallError, RetryError } from "ai";

import { ModelRefusal } from "#contracts/enums/model-refusal.enum";

/** The statuses that say the provider could not answer now rather than that it refused the call. */
const UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([408, 409, 429]);

/**
 * The refusal of a failed model call, or `undefined` when `error` is not a provider's API call error.
 *
 * @example
 * modelRefusalOf(new APICallError({ message: "down", url, requestBodyValues: {}, statusCode: 503 })); // "provider_unavailable"
 */
export function modelRefusalOf(error: unknown): ModelRefusal | undefined {
  const call = RetryError.isInstance(error) ? error.lastError : error;
  if (!APICallError.isInstance(call)) return undefined;
  const status = call.statusCode;
  if (status === undefined || status >= 500 || UNAVAILABLE_STATUSES.has(status))
    return ModelRefusal.ProviderUnavailable;
  return ModelRefusal.ProviderRefused;
}
