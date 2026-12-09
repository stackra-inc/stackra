/**
 * Stackra file contract:
 * Purpose: `requireOk`, the one mapping of an upstream's error status to a catalogued refusal: a 2xx or 3xx answer is
 *          returned as it is, a 429 or a 5xx becomes `UpstreamFailedError`, any other 4xx `UpstreamRefusedError`.
 * Boundary: cancels the body of an answer it refuses, so the connection is freed. It carries the host and status,
 *           never the path, the query or the body. A call site with its own refusal for a status (an OAuth
 *           `invalid_grant`, a 404 that means "absent") reads the response itself and calls this for the rest.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (envelope and kinds); ADR 0260 (amendment 2026-12-09, decision O4, STA-3923).
 */
import { UpstreamFailedError } from "#core/errors/upstream-failed.error";
import { UpstreamRefusedError } from "#core/errors/upstream-refused.error";

/** The status a rate-limited upstream answers with; retryable, so it maps to `UpstreamFailedError`. */
const TOO_MANY_REQUESTS = 429;

/** The first status that is a refusal. */
const FIRST_CLIENT_ERROR = 400;

/** The first status that is an upstream failure. */
const FIRST_SERVER_ERROR = 500;

/**
 * Returns `response` when it is not an error status; throws its catalogued refusal otherwise.
 *
 * @example
 * const response = requireOk(await outboundFetch(url, { name: "feature_flags.posthog", timeout }));
 * @throws UpstreamFailedError when the upstream answered 429 or a 5xx.
 * @throws UpstreamRefusedError when the upstream answered any other 4xx.
 */
export async function requireOk(response: Response): Promise<Response> {
  const { status } = response;
  if (status < FIRST_CLIENT_ERROR) return response;
  const host = response.url === "" ? "" : new URL(response.url).host;
  await response.body?.cancel().catch(() => undefined);
  if (status >= FIRST_SERVER_ERROR || status === TOO_MANY_REQUESTS)
    throw UpstreamFailedError.create({ host, status });
  throw UpstreamRefusedError.create({ host, status });
}
