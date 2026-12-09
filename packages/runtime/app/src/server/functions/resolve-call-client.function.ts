/**
 * Stackra file contract:
 * Purpose: `resolveCallClient`, the network client one inbound call came from (`CallClient`: its address and user
 *          agent), which the action pipeline keys an anonymous caller's rate limits by (STA-3968). The address is, in
 *          order: the visitor address an edge Worker signed (`FORWARDED_CLIENT_HEADER`, or for one release the legacy
 *          `stackra-visitor` when its value has the signed-address form) once its HMAC verifies under one of the edge
 *          signing keys and its age is inside `maxAgeSeconds`; else the trusted proxy header the host configured
 *          (`HttpConfig.clientAddressHeader`, the right-most entry of a list); else the transport's own peer address
 *          (the socket's on Node, Cloudflare's `CF-Connecting-IP` on Workers, which a client cannot set there).
 * Boundary: pure apart from Web Crypto; it never throws on a bad header. A forged, stale, malformed or unsigned
 *           forwarded address counts for nothing and the next source decides, so a client never chooses its own
 *           bucket. The signed address must be an IP address's characters (hex digits, `.` and `:`, an optional
 *           `%zone`), which also keeps the message apart from the edge request signature's (`signEdgeRequest`, whose
 *           input has newlines). Every key is tried, so the time taken does not say which one matched. The address is
 *           personal data: it is returned for the rate-limit step and `ctx.client`, never logged here.
 * Runtime: node (and Workers under `nodejs_compat`: Web Crypto only)
 * Governing contract: ADR 0217 (amendment of 2026-12-09: anonymous callers are limited by address, STA-3968); ADR 0437
 *                     (decision 4: the edge signing keys, two during a rotation); ADR 0136 (`CallClient`).
 */
import { FORWARDED_CLIENT_HEADER, LEGACY_FORWARDED_CLIENT_HEADER } from "@stackra/contracts";

import { hmacBase64Url } from "#core/functions/hmac-base64url.function";
import type { ResolveCallClientOptions } from "#server/types/resolve-call-client-options.type";
import type { ServedCallClient } from "#server/types/served-call-client.type";

/** An IP address as text: hex digits, dots and colons, and an optional zone; nothing a signed message could hide in. */
const ADDRESS = /^[0-9A-Fa-f.:]{2,45}(?:%[0-9A-Za-z._-]{1,32})?$/;

/** The signed forwarded address: `<address>;<unix seconds>;<base64url signature>`. */
const SIGNED = /^([^;]+);(\d{1,12});([A-Za-z0-9_-]{16,128})$/;

/** Whether `left` and `right` are equal, in time that does not depend on where they differ. */
function sameText(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1)
    // oxlint-disable-next-line unicorn/prefer-code-point -- base64url text: every character is one code unit
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

/** The address in `value` when it is a signed forwarded address that verifies and is fresh, else `undefined`. */
async function verifiedAddress(
  value: string,
  options: ResolveCallClientOptions,
): Promise<string | undefined> {
  const match = SIGNED.exec(value.trim());
  if (match === null || options.keys === undefined) return undefined;
  const [, address = "", seconds = "", signature = ""] = match;
  if (!ADDRESS.test(address)) return undefined;
  const now = (options.now ?? Date.now()) / 1000;
  if (Math.abs(now - Number(seconds)) > (options.maxAgeSeconds ?? 60)) return undefined;
  let valid = false;
  for (const key of await options.keys()) {
    if (key === "") continue;
    // every key is tried, so the time taken does not say which one matched
    if (sameText(await hmacBase64Url(`${address};${seconds}`, key), signature)) valid = true;
  }
  return valid ? address : undefined;
}

/** The right-most entry of a proxy header's list (the one the host's own proxy appended), or `undefined`. */
function lastEntry(value: string | null): string | undefined {
  const entry = value?.split(",").at(-1)?.trim();
  return entry === undefined || entry === "" || !ADDRESS.test(entry) ? undefined : entry;
}

/**
 * The client `request` came from, or `undefined` when no source names an address.
 *
 * @example
 * const client = await resolveCallClient(request, {
 *   remoteAddress: req.socket.remoteAddress,
 *   trustedHeader: httpConfig.clientAddressHeader,
 *   keys: () => edgeSigningKeys.active(),
 * });
 */
export async function resolveCallClient(
  request: Request,
  options: ResolveCallClientOptions,
): Promise<ServedCallClient | undefined> {
  const forwarded =
    request.headers.get(FORWARDED_CLIENT_HEADER) ??
    // one release only: an older edge Worker's name, read when it holds a signed address, never a visitor token
    request.headers.get(LEGACY_FORWARDED_CLIENT_HEADER);
  const signed = forwarded === null ? undefined : await verifiedAddress(forwarded, options);
  const trusted =
    options.trustedHeader === undefined || options.trustedHeader === ""
      ? undefined
      : lastEntry(request.headers.get(options.trustedHeader));
  const remote =
    options.remoteAddress === undefined || options.remoteAddress === ""
      ? undefined
      : options.remoteAddress;
  const address = signed ?? trusted ?? remote;
  if (address === undefined) return undefined;
  const userAgent = request.headers.get("user-agent");
  return { address, ...(userAgent === null || userAgent === "" ? {} : { userAgent }) };
}
