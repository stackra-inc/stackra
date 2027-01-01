/**
 * Stackra file contract:
 * Purpose: `egressFetch(input, init)`, `fetch` behind the egress guard: before each hop it runs `assertEgress` on the
 *          URL (text, then every resolved address), sends through the runtime's `connect` (on Node, a socket pinned to
 *          the checked address, SNI and Host kept), and handles redirects by hand: up to `egress.maxRedirects` hops,
 *          each checked again, the method and body changed as `fetch` would (303, and 301 or 302 after a POST, become
 *          a GET without a body) and the credentials headers dropped when the origin changes. With no redirect allowed
 *          (the default) a 3xx is returned as it came.
 * Boundary: it adds no timeout and no retry: the caller's signal is kept, and the shared outbound-call function
 *           (`outboundFetch` of @stackra/transport, STA-3923) wraps it as its terminal fetch through `egressTransport`.
 *           A refusal is `EgressRefusedError`, thrown before anything is sent to the refused hop. A body is read into
 *           memory only when a redirect may need to replay it. This file and the runtimes are the only places in a
 *           package that call the platform's fetch on a URL someone else chose.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decisions 1 to 3).
 */
import { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";
import { EgressRefusedError } from "#core/errors/egress-refused.error";
import { assertEgress } from "#core/functions/assert-egress.function";
import { hostOf } from "#core/functions/host-of.function";
import { egressRuntime } from "#core/functions/egress-runtime.function";
import type { EgressFetchInit } from "#core/types/egress-fetch-init.type";

/** The statuses that carry a `location` to follow. */
const REDIRECTS: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);

/** The headers `fetch` drops when a redirect leaves the origin. */
const CREDENTIAL_HEADERS = ["authorization", "cookie", "proxy-authorization"] as const;

/** The request for the next hop of a `status` redirect from `request` to `next`. */
function redirected(
  request: Request,
  next: URL,
  status: number,
  body: ArrayBuffer | undefined,
): Request {
  const toGet =
    (status === 303 && request.method !== "HEAD") ||
    ((status === 301 || status === 302) && request.method === "POST");
  const headers = new Headers(request.headers);
  if (next.origin !== new URL(request.url).origin)
    for (const name of CREDENTIAL_HEADERS) headers.delete(name);
  if (toGet)
    for (const name of ["content-type", "content-length", "content-encoding"]) headers.delete(name);
  return new Request(next, {
    method: toGet ? "GET" : request.method,
    headers,
    redirect: "manual",
    signal: request.signal,
    ...(toGet || body === undefined ? {} : { body }),
  });
}

/**
 * Sends one request within the egress guard.
 *
 * @throws EgressRefusedError when the URL or a redirect hop is refused, or the redirects go past `maxRedirects`.
 * @throws the runtime's network error, or the signal's reason when the caller aborted.
 * @example
 * const response = await egressFetch(endpoint.url, {
 *   method: "POST",
 *   body,
 *   egress: { maxRedirects: 0 },
 *   signal,
 * });
 */
export async function egressFetch(
  input: string | URL | Request,
  init: EgressFetchInit = {},
): Promise<Response> {
  const { egress: policy = {}, runtime = egressRuntime(), ...requestInit } = init;
  const maxRedirects = policy.maxRedirects ?? 0;
  let request = new Request(input, { ...requestInit, redirect: "manual" });
  // Read only when a 307 or 308 may have to send it again; a stream can be read once.
  const replay =
    maxRedirects > 0 && request.body !== null ? await request.clone().arrayBuffer() : undefined;
  for (let hop = 0; ; hop += 1) {
    const { addresses } = await assertEgress(request.url, policy, runtime);
    const response = await runtime.connect(request, addresses[0]);
    const location = response.headers.get("location");
    if (maxRedirects === 0 || !REDIRECTS.has(response.status) || location === null) return response;
    await response.body?.cancel();
    const next = URL.canParse(location, request.url) ? new URL(location, request.url) : undefined;
    if (next === undefined)
      throw EgressRefusedError.create({ host: "", reason: EgressRefusalReason.Url });
    if (hop >= maxRedirects)
      throw EgressRefusedError.create({
        host: hostOf(next),
        reason: EgressRefusalReason.TooManyRedirects,
      });
    request = redirected(request, next, response.status, replay);
  }
}
