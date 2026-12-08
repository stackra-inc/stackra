/**
 * Stackra file contract:
 * Purpose: `WHITE_LABEL_SCHEMA`, the per-tenant build variants of a mobile app: the entitlement that turns them on
 *          for a tenant, the publishing modes offered (`managed` under the platform's store account,
 *          `bring-your-own` under the tenant's connected one), the platform's own store identities the mobile job
 *          checks a member's account against (ADR 0545 decision 6: the platform's Apple team ids, and whether a
 *          member's Android binary may publish under the platform's Play account), and the distinctness questions a
 *          member answers before its own branded app is built.
 * Boundary: internal; the root `mobile` and the app runway `release.mobile` compose it. The entitlement is an
 *           entitlement key, `<module>.<name>` in snake_case, the shape `entitlementKey` checks and the plan
 *           snapshot's grants are keyed by, so the OS event's grants can match it. Shape only: the build is the
 *           tenant-started mobile job's, started by an OS event, never by a repository change. The platform's team
 *           ids and the questions are product data here, never values in code (ADR 0545 enforcement); the default
 *           questions are `WHITE_LABEL_DISTINCTNESS_DEFAULTS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (tenant-started builds), app-shells D14 (managed or bring-your-own); ADR 0545
 *                     (decisions 4 and 6); STA-3734; the Commerce gap row "runway app schema has no per-tenant build
 *                     variants".
 */
import { z } from "zod";

/** An entitlement key with its name: `<module>.<name>`, one snake_case segment each (ADR 0264, `entitlementKey`). */
const ENTITLEMENT_KEY = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

/** An Apple developer team id: ten upper-case letters and digits, as App Store Connect shows it (`ABCDE12345`). */
const APPLE_TEAM_ID = /^[A-Z0-9]{10}$/;

/** A distinctness question id: one snake_case word or more (`own_content`). */
const QUESTION_ID = /^[a-z][a-z0-9_]*$/;

/**
 * `{ entitlement: "storefront.white_label", modes: ["managed", "bring-your-own"],
 *    platform: { appleTeams: ["ABCDE12345"], playMemberBinaries: false }, distinctness: ["name_and_brand"] }`.
 */
export const WHITE_LABEL_SCHEMA = z.strictObject({
  entitlement: z
    .string()
    .regex(
      ENTITLEMENT_KEY,
      "An entitlement key: <module>.<name>, snake_case (storefront.white_label)",
    )
    .optional(),
  modes: z.array(z.enum(["managed", "bring-your-own"])).optional(),
  // The platform's (Figentra's) own store identities, which a member's branded app never publishes under.
  platform: z
    .strictObject({
      // Every Apple team id that is the platform's. The mobile job refuses a member's own App Store connection whose
      // team is one of them (or the app's own `identity.ios.team`), so a branded binary cannot reach Figentra's
      // account through a "member" connection.
      appleTeams: z
        .array(z.string().regex(APPLE_TEAM_ID, "An Apple team id: ten letters and digits"))
        .optional(),
      // ADR 0545 decision 4: whether a member's branded Android binary may publish under the platform's Play
      // account. Off (absent or false) by default; only the owner turns it on, per product.
      playMemberBinaries: z.boolean().optional(),
    })
    .optional(),
  // The distinctness question ids a member answers (ADR 0545 decision 6) before its own branded app is built; absent,
  // the defaults of `WHITE_LABEL_DISTINCTNESS_DEFAULTS` apply.
  distinctness: z
    .array(z.string().regex(QUESTION_ID, "A question id in snake_case"))
    .refine(
      (questions) => new Set(questions).size === questions.length,
      "A question is listed more than once",
    )
    .optional(),
});
