/**
 * Stackra file contract:
 * Purpose: `SERVICE_PRINCIPALS_CONFIG_SCHEMA`, the zod schema this package ships for `ServicePrincipalsConfig`
 *          (exported as `ServicePrincipalsConfig$`): the list of service principals a receiving service accepts, each
 *          with its token subject, its `svc_` id, its `<product>.<member>` key and the tenant it is bound to, if any.
 * Boundary: the stand-in for what gen writes for this package (STA-339). It parses nothing into an empty list, which
 *           refuses every service token, so a service with no list behaves as before. A subject listed twice is
 *           refused, so one subject never names two principals; the check sits on the list, not on the object, so a
 *           member's generated schema can still `.extend` this one.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0209 (decision 3); ADR 0135 (decisions 1 and 2: the public id form);
 *                     STA-3565.
 */
import { z } from "zod";

/** The 26 Crockford base32 characters after a public id's prefix, either case (ADR 0135 decision 1). */
const BODY = "[0-9a-hjkmnp-tv-z]{26}";

/** One service principal row. */
const PRINCIPAL = z.object({
  subject: z
    .string()
    .regex(/^[^\s]{1,200}$/, "Expected the service account's user id (the token's sub)"),
  id: z
    .string()
    .regex(
      new RegExp(`^svc_${BODY}$`, "i"),
      "Expected a service principal id (svc_ and 26 characters)",
    ),
  key: z
    .string()
    .regex(/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$/, "Expected <product>.<member> (ship.shipping)"),
  scopeId: z
    .string()
    .regex(new RegExp(`^[a-z]{2,6}_${BODY}$`, "i"), "Expected a public id (scp_ and 26 characters)")
    .optional(),
});

/** The shipped `ServicePrincipalsConfig$`. */
export const SERVICE_PRINCIPALS_CONFIG_SCHEMA = z.object({
  principals: z
    .array(PRINCIPAL)
    .refine(
      (rows) => new Set(rows.map((row) => row.subject)).size === rows.length,
      "Expected each subject once",
    )
    .default([]),
});
