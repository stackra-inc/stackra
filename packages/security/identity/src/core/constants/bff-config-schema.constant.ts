/**
 * Stackra file contract:
 * Purpose: `BFF_CONFIG_SCHEMA`, the zod schema this package ships for `BffConfig` (exported as `BffConfig$`): the
 *          BFF's client secret, cookie key and the previous cookie key kept while it rotates (secrets, by name), the
 *          session cookie's name, the callback URL
 *          registered at the provider, the app origins a sign-in may return to, where the browser goes after
 *          sign-out, how long a session, its sealed claims and a sign-in attempt last, how often a session's provider
 *          session is checked for revocation (STA-3978), and the native app's verified link (an https
 *          Universal Link or App Link, never a custom scheme) with its one-time code's lifetime (STA-3684).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; an unset URL, origin list or key means the BFF refuses to serve. The cookie name keeps
 *           the `__Host-` prefix (Secure, `Path=/`, no `Domain`). An origin is a scheme and host, optionally
 *           `*.`-wildcarded, never a path; the first is the default and is exact. The defaults equal `BffOptions`'
 *           initializers.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0173 and ADR 0257 (secrets are names); ADR 0206 (decision 8);
 *                     STA-1566; STA-3684.
 */
import { url } from "@stackra/validation";
import { z } from "zod";

/** A `__Host-` cookie name (RFC 6265bis section 4.1.3.2). */
const COOKIE_NAME = /^__Host-[A-Za-z0-9_-]+$/;

/** An origin a sign-in may return to: `https://console.acme.example` or `https://*.acme.example`. */
const ORIGIN = /^https?:\/\/(\*\.)?[^/\s*?#]+$/;

/** The shipped `BffConfig$`. */
export const BFF_CONFIG_SCHEMA = z.object({
  clientSecret: z.string().default(""),
  cookieKey: z.string().default(""),
  // the key a rotation retired: cookies sealed under it still open until they lapse, new ones never use it
  previousCookieKey: z.string().default(""),
  cookieName: z.string().regex(COOKIE_NAME).default("__Host-stackra_session"),
  redirectUri: z.union([url(), z.literal("")]).default(""),
  returnOrigins: z
    .array(z.string().regex(ORIGIN))
    .refine((origins) => origins[0]?.includes("*") !== true, {
      message: "The first return origin is exact: it is the default",
    })
    .default(() => []),
  postLogoutUri: z.union([url(), z.literal("")]).default(""),
  // at most a day: a session's claims and permissions are sealed in, so it is never trusted longer (STA-3978)
  sessionMinutes: z.number().int().min(5).max(1440).default(480),
  claimsMinutes: z.number().int().min(5).max(1440).default(60),
  sessionCheckSeconds: z.number().int().min(0).max(900).default(60),
  flowMinutes: z.number().int().min(1).max(60).default(10),
  // An https link only: a custom scheme can be claimed by any app, which is the redirect hijack this closes.
  nativeCallbackUrl: z
    .union([url().refine((value) => value.startsWith("https://"), "An https link"), z.literal("")])
    .default(""),
  nativeCodeSeconds: z.number().int().min(10).max(300).default(60),
});
