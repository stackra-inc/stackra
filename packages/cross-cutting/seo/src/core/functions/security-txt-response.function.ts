/**
 * Stackra file contract:
 * Purpose: `securityTxtResponse`, what a site answers for its security contact file: `200` with the text of
 *          `security.txt` at `/.well-known/security.txt`, a `301` from the legacy `/security.txt` to it, and `null`
 *          for every other path (or when the site names no contact), so the caller falls through to its next route.
 * Boundary: depends on the request URL, the configuration and the clock only, never on the visitor. The expiry is
 *           `now` plus the configured days, rounded up to midnight UTC, so the served file (and a copy cached for a
 *           day) never expires while the site is up; `Canonical` is
 *           the request origin's well-known URL when that origin is https (a local http host writes none). A site with
 *           no contact gets `null` (a 404), because RFC 9116 makes `Contact` required and an empty file would be
 *           invalid. It builds a `Response`, which Node 24 and Workers both provide.
 * Runtime: isomorphic
 * Governing contract: RFC 9116 (sections 3 and 2.5.5); ADR 0301; ADR 0297 (decision 4: answers depend on the URL).
 */
import type { SeoOptions } from "#core/schemas/seo-options.schema";

import { SECURITY_TXT_PATH } from "#core/constants/security-txt-path.constant";
import { securityTxt } from "#core/functions/security-txt.function";

/** The legacy top-level path; RFC 9116 allows it to redirect to the well-known path. */
const LEGACY_PATH = "/security.txt";

/** One day in milliseconds. */
const DAY_MS = 86_400_000;

/**
 * The answer for `request` when it asks for `security.txt`, or `null`.
 *
 * @example
 * // a resource route of the web member, or the Worker's fetch handler
 * const answer = securityTxtResponse(request.url, ctx.config(SeoConfig).securityTxt);
 * if (answer) return answer;
 * @param request - the request URL.
 * @param options - the `securityTxt` field of `SeoConfig`.
 * @param now - the clock, for tests; defaults to the current time.
 * @throws TypeError when the URL cannot be parsed, or a configured value is invalid (the shipped schema refuses
 *         those at config build, so this means the schema was bypassed).
 */
export function securityTxtResponse(
  request: string | URL,
  options: SeoOptions["securityTxt"],
  now: Date = new Date(),
): Response | null {
  const url = new URL(request);
  if (options.contact.length === 0) return null;
  if (url.pathname === LEGACY_PATH)
    return new Response(null, {
      status: 301,
      headers: { Location: new URL(SECURITY_TXT_PATH, url.origin).href },
    });
  if (url.pathname !== SECURITY_TXT_PATH) return null;
  const body = securityTxt({
    contact: options.contact,
    // The first midnight UTC at or after `now` plus the days, so every request of one day serves the same bytes and
    // caches well. Rounding up (never down) keeps the expiry at least `expiresInDays` away, so a copy cached for the
    // one day of `Cache-Control` never outlives its own date, even with `expiresInDays: 1`.
    expires: new Date(
      Math.ceil((now.getTime() + options.expiresInDays * DAY_MS) / DAY_MS) * DAY_MS,
    ),
    encryption: options.encryption,
    acknowledgments: options.acknowledgments,
    policy: options.policy,
    hiring: options.hiring,
    preferredLanguages: options.preferredLanguages,
    // Only an https origin is written: RFC 9116 asks for https web URIs, and a local http dev host is not canonical.
    canonical: url.protocol === "https:" ? [new URL(SECURITY_TXT_PATH, url.origin).href] : [],
  });
  return new Response(body, {
    status: 200,
    headers: {
      // RFC 9116 section 3: text/plain with a UTF-8 charset.
      "Content-Type": "text/plain; charset=utf-8",
      // One day, the same granularity as the expiry, so a cached copy never outlives its date by more.
      "Cache-Control": "public, max-age=86400",
    },
  });
}
