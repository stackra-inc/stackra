/**
 * Stackra file contract:
 * Purpose: `SeoConfig$`, the zod schema of the SEO options: the package's shipped `X$`, which `buildConfig` validates
 *          `SeoConfig` (and a member's override) with, and which a member's generated schemas reuse through
 *          `SeoConfig$.extend(...)` instead of recompiling.
 * Boundary: mirrors `SeoOptions` field for field, with field rules only and every field defaulted, so `.parse({})`
 *           gives the defaults and gen's override schema can `.extend` it. A robots user agent is one token and every
 *           robots path starts with `/` and holds no line break, so a configured value cannot add a directive.
 *           `zod` is imported here only because gen does not yet compile this package's schemas.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0301 (decisions 2 and 3); registry v3.1 section 5 item 3; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { type Duration, Enum } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";
import { z } from "zod";

import { OG_FONT_TIMEOUT } from "#core/constants/og-font-timeout.constant";
import { OgKind } from "#core/enums/og-kind.enum";

/** A robots path: rooted, one line. */
const ROBOTS_PATH = z
  .string()
  .startsWith("/")
  .max(2048)
  .regex(/^[^\r\n]*$/);

/** A `security.txt` contact: a `mailto:`, `https://` or `tel:` URI on one line (RFC 9116 section 2.5.3). */
const SECURITY_CONTACT = z
  .string()
  .max(2048)
  .regex(/^(?:mailto:|https:\/\/|tel:)[^\s]+$/);

/** A `security.txt` web URI: https only (RFC 9116 section 2.5), one line. */
const SECURITY_URL = z
  .string()
  .max(2048)
  .regex(/^https:\/\/[^\s]+$/);

/** A positive whole number of pixels within what an Open Graph card needs. */
const PIXELS = z.int().min(200).max(4096);

// shortcut: authored until gen compiles this package's SeoOptions into #stackra/schemas; replace it with STA-339.
/** The schema of `SeoOptions`, with its defaults; extendable by a member's generated override schema. */
export const SeoConfig$ = z.object({
  titleTemplate: z.string().min(2).max(200).includes("%s").default("%s"),
  robots: z
    .record(
      z.string().regex(/^[A-Za-z0-9*._-]{1,128}$/),
      z.object({ allow: z.array(ROBOTS_PATH), disallow: z.array(ROBOTS_PATH) }),
    )
    .default(() => ({ "*": { allow: ["/"], disallow: [] } })),
  sitemapPageSize: z.int().min(1).max(50_000).default(10_000),
  noindexParams: z.array(z.string().min(1).max(128)).default(() => []),
  consumedSitemaps: z.boolean().default(false),
  og: z
    .object({
      kinds: z.array(z.enum(Enum.values(OgKind))).min(1),
      width: PIXELS,
      height: PIXELS,
      cacheSeconds: z.int().min(0).max(31_536_000),
      fontTimeout: z
        .custom<Duration>(isOutboundTimeout, {
          message: "fontTimeout is a Duration above zero and up to 5 minutes, such as PT5S",
        })
        .default(OG_FONT_TIMEOUT),
    })
    .default(() => ({
      kinds: Enum.values(OgKind),
      width: 1200,
      height: 630,
      cacheSeconds: 86_400,
      fontTimeout: OG_FONT_TIMEOUT,
    })),
  securityTxt: z
    .object({
      contact: z.array(SECURITY_CONTACT).max(20),
      expiresInDays: z.int().min(1).max(365),
      encryption: z.array(SECURITY_URL).max(20),
      acknowledgments: z.array(SECURITY_URL).max(20),
      policy: z.array(SECURITY_URL).max(20),
      hiring: z.array(SECURITY_URL).max(20),
      preferredLanguages: z
        .array(z.string().regex(/^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*$/))
        .max(20),
    })
    .default(() => ({
      contact: [],
      expiresInDays: 180,
      encryption: [],
      acknowledgments: [],
      policy: [],
      hiring: [],
      preferredLanguages: [],
    })),
  hreflang: z.boolean().default(true),
  jsonLd: z.boolean().default(true),
});
