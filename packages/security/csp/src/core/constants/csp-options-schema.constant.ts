/**
 * Stackra file contract:
 * Purpose: `CSP_OPTIONS_SCHEMA`, the zod schema of `CspOptions` that this package ships (its `X$`): three lists of
 *          added sources, each source matching `CSP_SOURCE_PATTERN`, the report-only switch, the HSTS fields, the
 *          referrer policy, the `Cross-Origin-Resource-Policy` value, the violation-report endpoint, the
 *          permissions-policy allowances and the framers per path, with the class's defaults, and
 *          the running environment with the dated waiver. A deployed environment (`isDeployedEnvironment` of
 *          @stackra/config: `preview`, `staging`, `production`) refuses `reportOnly: true` (a report-only policy
 *          enforces nothing, `frame-ancestors` included) and an HSTS max-age under one year (31,536,000 seconds), so
 *          `buildConfig` (and with it boot) fails with `ConfigInvalidError` naming the field and the value to set
 *          (STA-3920), unless `waiver` (`{ reason, until: "YYYY-MM-DD" }`) is set and `until` has not passed.
 * Boundary: the stand-in for what gen will write for this package; `buildConfig` validates the configuration with it
 *           at boot, so a source that would loosen the policy fails the boot, not a request. A permissions allowance
 *           names a baseline feature and lists `self` or host sources only (never `*`). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844). The refusal is a refinement of the object, so `.shape` stays readable. A waiver lifts the two
 *           refusals until the end of its `until` day (UTC) and no longer: an expired one waives nothing, so the
 *           weakening has to be renewed in review. Dev and test take no refusal. Internal: `csp-options.schema.ts`
 *           registers it, and it is not exported from the entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0146 as amended; ADR 0334 (rule 12,
 *                     note of 2026-12-09); ADR 0296 (amendment 2026-11-26); owner round 3 #34; STA-2844; STA-3920.
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { z } from "zod";

import { CROSS_ORIGIN_RESOURCE_POLICIES } from "#core/constants/cross-origin-resource-policies.constant";
import { CSP_SOURCE_PATTERN } from "#core/constants/csp-source-pattern.constant";
import { FRAME_ANCESTOR_PATH_PATTERN } from "#core/constants/frame-ancestor-path-pattern.constant";
import { FRAME_ANCESTOR_PATTERN } from "#core/constants/frame-ancestor-pattern.constant";
import { HSTS_MIN_DEPLOYED_SECONDS } from "#core/constants/hsts-min-deployed-seconds.constant";
import { PERMISSIONS_POLICY_BASELINE } from "#core/constants/permissions-policy-baseline.constant";
import { REFERRER_POLICIES } from "#core/constants/referrer-policies.constant";
import { REPORT_ENDPOINT_PATTERN } from "#core/constants/report-endpoint-pattern.constant";
import { SCRIPT_ORIGIN_PATTERN } from "#core/constants/script-origin-pattern.constant";

/** One permissions-policy source: `self` or one host source. */
const ALLOW_SOURCE = z.union([z.literal("self"), z.string().regex(CSP_SOURCE_PATTERN)]);

/** The dated waiver: why a deployed environment keeps a weaker policy, and the last day (UTC) it may. */
const WAIVER = z.object({
  reason: z.string().trim().min(1),
  until: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((day) => !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && toDay(day) === day, {
      message: "is not a calendar date (YYYY-MM-DD)",
    }),
});

/** `day` as the calendar date `Date` settles it, so `2026-02-31` does not pass for a day. */
function toDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10);
}

/** The shipped `CspOptions$`. */
export const CSP_OPTIONS_SCHEMA = z
  .object({
    extraConnectSrc: z.array(z.string().regex(CSP_SOURCE_PATTERN)).default(() => []),
    extraFrameSrc: z.array(z.string().regex(CSP_SOURCE_PATTERN)).default(() => []),
    extraImgSrc: z.array(z.string().regex(CSP_SOURCE_PATTERN)).default(() => []),
    reportOnly: z.boolean().default(false),
    hstsMaxAgeSeconds: z.number().int().min(0).default(63_072_000),
    hstsIncludeSubDomains: z.boolean().default(true),
    hstsPreload: z.boolean().default(false),
    referrerPolicy: z.enum(REFERRER_POLICIES).default("strict-origin-when-cross-origin"),
    crossOriginResourcePolicy: z.enum(CROSS_ORIGIN_RESOURCE_POLICIES).default("same-site"),
    reportEndpoint: z.string().regex(REPORT_ENDPOINT_PATTERN).default(""),
    permissionsAllow: z
      .partialRecord(z.enum(PERMISSIONS_POLICY_BASELINE), z.array(ALLOW_SOURCE))
      .default(() => ({})),
    frameAncestors: z
      .record(
        z.string().regex(FRAME_ANCESTOR_PATH_PATTERN),
        z.union([z.literal("request"), z.array(z.string().regex(FRAME_ANCESTOR_PATTERN))]),
      )
      .default(() => ({})),
    thirdPartyScripts: z
      .record(z.string().regex(SCRIPT_ORIGIN_PATTERN), z.string().regex(/^[a-z][a-z0-9_]*$/))
      .default(() => ({})),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: z
      .enum(Object.values(StackraEnvironment) as [StackraEnvironment, ...StackraEnvironment[]])
      .default(StackraEnvironment.Dev),
    waiver: WAIVER.optional(),
  })
  .superRefine((value, context) => {
    if (!isDeployedEnvironment(value.environment)) return;
    const today = new Date().toISOString().slice(0, 10);
    const waived = value.waiver !== undefined && value.waiver.until >= today;
    if (waived) return;
    const why =
      value.waiver === undefined
        ? "set `waiver: { reason, until }` to keep it for a dated while"
        : `the waiver ran out on ${value.waiver.until}: renew it with a new \`until\` date`;
    if (value.reportOnly)
      context.addIssue({
        code: "custom",
        path: ["reportOnly"],
        message:
          `a report-only policy enforces nothing (frame-ancestors included), so ${value.environment} refuses it: ` +
          `set reportOnly to false (runway config.csp.reportOnly), or ${why}`,
      });
    if (value.hstsMaxAgeSeconds < HSTS_MIN_DEPLOYED_SECONDS)
      context.addIssue({
        code: "custom",
        path: ["hstsMaxAgeSeconds"],
        message:
          `an HSTS max-age under one year lets a browser forget the https-only rule, so ${value.environment} ` +
          `refuses it: set hstsMaxAgeSeconds to ${HSTS_MIN_DEPLOYED_SECONDS} or more (runway ` +
          `config.csp.hstsMaxAgeSeconds), or ${why}`,
      });
  });
