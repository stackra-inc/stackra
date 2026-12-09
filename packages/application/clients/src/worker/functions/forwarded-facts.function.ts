/**
 * Stackra file contract:
 * Purpose: `forwardedFacts`, the headers a Worker forwards from the visitor's request to the gateway: its W3C
 *          `traceparent` (one trace from the edge to the services), its `Sec-Purpose` (a prefetch is not a visit), and
 *          the visitor's address signed with HMAC-SHA256 as `FORWARDED_CLIENT_HEADER` (`stackra-forwarded-client`).
 * Boundary: the address header is `<address>;<unix seconds>;<base64url HMAC-SHA256 of "<address>;<unix seconds>">`;
 *           the gateway passes it on as sent and the service verifies the signature and the age under its edge signing
 *           keys (`resolveCallClient` in `@stackra/app/server`) before its rate limits key an anonymous caller by the
 *           address, so a client cannot set it: the key must be one of the services' `STACKRA_EDGE_SIGNING_KEYS`. The
 *           address is Cloudflare's `CF-Connecting-IP`; without it no address header is sent. A header the request
 *           lacks is not forwarded. Until STA-3968 the header was `Stackra-Visitor`, which is the visitor-token header
 *           (`stackra-visitor`) in another case: one `Headers` kept only one of the two.
 * Runtime: worker
 * Governing contract: ADR 0237 (generated gateway); ADR 0184 (trace context); ADR 0284 (Workers); ADR 0217 (amendment
 *                     of 2026-12-09: anonymous callers are limited by address, STA-3968).
 */
import { FORWARDED_CLIENT_HEADER } from "@stackra/contracts";

import type { ForwardedFactsOptions } from "#worker/types/forwarded-facts-options.type";

/** The bytes as unpadded base64url. */
function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/**
 * The facts of `request` to forward.
 *
 * @throws RangeError when `signingKey` is empty.
 * @example
 * createPublicClients({ ..., forward: forwardedFacts(request, { signingKey: env.visitorSigningKey }) });
 */
export async function forwardedFacts(
  request: Request,
  options: ForwardedFactsOptions,
): Promise<Readonly<Record<string, string>>> {
  if (options.signingKey === "")
    throw new RangeError("forwardedFacts needs a signing key for the visitor's address");
  const facts: Record<string, string> = {};
  const traceparent = request.headers.get("traceparent");
  if (traceparent !== null) facts["traceparent"] = traceparent;
  const purpose = request.headers.get("Sec-Purpose");
  if (purpose !== null) facts["Sec-Purpose"] = purpose;
  const address = request.headers.get("CF-Connecting-IP");
  if (address !== null) {
    const encoder = new TextEncoder();
    const signed = `${address};${Math.floor(Date.now() / 1000)}`;
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(options.signingKey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(signed));
    facts[FORWARDED_CLIENT_HEADER] = `${signed};${base64url(new Uint8Array(signature))}`;
  }
  return Object.freeze(facts);
}
