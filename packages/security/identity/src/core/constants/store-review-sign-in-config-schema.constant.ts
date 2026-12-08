/**
 * Stackra file contract:
 * Purpose: `STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA`, the zod schema this package ships for `StoreReviewSignInConfig`
 *          (exported as `StoreReviewSignInConfig$`): the review address, the review code (a secret), the code's length
 *          and the checks a minute and a day.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults, which equal `StoreReviewSignInOptions`' initializers (tested): no address and no code, so
 *           the feature ships off. The address is an email or empty; the code is any string here, and the service
 *           refuses one that is not `codeLength` digits (fails closed) rather than failing the whole configuration.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0294 (decision 26); ADR 0173 (secrets are names).
 */
import { z } from "zod";

/** An email address: one `@` with text on both sides and no space (the provider checks deliverability). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// shortcut: authored until gen compiles this package's StoreReviewSignInOptions into #stackra/schemas (STA-339).
/** The shipped `StoreReviewSignInConfig$`. */
export const STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA = z.object({
  address: z
    .union([z.literal(""), z.string().trim().toLowerCase().max(254).regex(EMAIL)])
    .default(""),
  code: z.string().default(""),
  codeLength: z.number().int().min(6).max(12).default(6),
  checksPerMinute: z.number().int().min(1).max(60).default(5),
  checksPerDay: z.number().int().min(1).max(1000).default(30),
});
