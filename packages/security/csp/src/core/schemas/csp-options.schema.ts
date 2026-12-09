/**
 * Stackra file contract:
 * Purpose: `CspOptions`, the fields of `CspConfig`: the sources a host adds to `connect-src`, `frame-src` and
 *          `img-src`, whether the policy is sent report-only, and the other security headers every response carries
 *          (HSTS, the referrer policy and the features the permissions policy allows), who may frame which path, the
 *          running environment and the dated waiver of the deployed-environment refusals (STA-3920).
 * Boundary: a plain shape class with defaults (no additions, enforcing, HSTS on for two years with subdomains, a strict
 *           referrer policy, every baseline feature off). Additions only: there is no field for `script-src` or
 *           `style-src` (both are nonce-based) or for any fixed directive or header. It registers this package's own
 *           schema for itself when the module loads. Dev and test take any value; a deployed environment
 *           (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as `readEnvironment` of @stackra/config
 *           settles it) refuses `reportOnly: true` and an HSTS max-age under one year at boot, unless `waiver` is set
 *           and its `until` day has not passed.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0237 (edge headers); ADR 0334 (rule 12, note of
 *                     2026-12-09); ADR 0296 (amendment 2026-11-26); owner round 3 #34; STA-2844; STA-3920.
 */
import { StackraEnvironment } from "@stackra/config";
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";

import { CSP_OPTIONS_SCHEMA } from "#core/constants/csp-options-schema.constant";
import type { CspWaiver } from "#core/types/csp-waiver.type";
import type { CrossOriginResourcePolicy } from "#core/types/cross-origin-resource-policy.type";
import type { PermissionsFeature } from "#core/types/permissions-feature.type";
import type { ReferrerPolicy } from "#core/types/referrer-policy.type";

/**
 * What a host adds to the baseline policy and headers.
 *
 * @example
 * export class CspConfig extends Config({ schema: CspOptions }) {}
 */
export class CspOptions extends Schema {
  /**
   * `Strict-Transport-Security` max-age in seconds; `0` tells browsers to forget an earlier HSTS answer. Dev and test
   * take any value; a deployed environment refuses less than one year (31,536,000) unless `waiver` is set.
   */
  @Int({
    min: 0,
  })
  hstsMaxAgeSeconds = 63_072_000;

  /** The `Referrer-Policy` header. */
  // reason: a closed set of header tokens kept as a string-literal union, with no `X$`
  @Field(CSP_OPTIONS_SCHEMA.shape.referrerPolicy)
  referrerPolicy: ReferrerPolicy = "strict-origin-when-cross-origin";

  /**
   * The `Cross-Origin-Resource-Policy` header: who may embed a response with a no-cors request. `same-site` by default,
   * so another site cannot pull the response into its page; `cross-origin` for a host that serves assets to other sites
   * (a media CDN), `same-origin` for the narrowest (STA-3979).
   */
  // reason: a closed set of header tokens kept as a string-literal union, with no `X$`
  @Field(CSP_OPTIONS_SCHEMA.shape.crossOriginResourcePolicy)
  crossOriginResourcePolicy: CrossOriginResourcePolicy = "same-site";

  /** Baseline features the host turns back on, each with its sources (`{ camera: ["self"] }` for a till's scanner). */
  // reason: a partial record keyed by feature name; the shipped schema checks each source
  @Field(CSP_OPTIONS_SCHEMA.shape.permissionsAllow)
  permissionsAllow: Partial<Record<PermissionsFeature, string[]>> = {};

  /**
   * Who may frame which path: `self` or https origins (`{ "/preview": ["https://console.pay.example"] }`), or
   * `"request"` for framers a per-request resolver passes (`{ "/c/*": "request" }`). A key is an exact path or a
   * `/*` prefix, which matches below the slash only (`/c/*` takes `/c/cs_1`, not `/c`). Every other path, and a
   * `"request"` path with nothing resolved, stays `frame-ancestors 'none'`. While `reportOnly`, `X-Frame-Options: DENY`
   * stays on every path, framed ones included, since a report-only policy enforces nothing.
   */
  // reason: a record keyed by path whose value is a list or the "request" literal; the shipped schema checks both
  @Field(CSP_OPTIONS_SCHEMA.shape.frameAncestors)
  frameAncestors: Record<string, string[] | "request"> = {};

  /**
   * Third-party script origins, each with the consent category that gates it: `necessary` always loads (a payment
   * SDK, `{ "https://js.stripe.com": "necessary" }`), any other loads only when the viewer granted that category
   * (`{ "https://connect.facebook.net": "marketing" }`). Exact https origins only; an unlisted script never loads.
   */
  // reason: a record keyed by origin whose value is a consent category code; the shipped schema checks both
  @Field(CSP_OPTIONS_SCHEMA.shape.thirdPartyScripts)
  thirdPartyScripts: Record<string, string> = {};

  /**
   * A dated waiver of the two deployed-environment refusals: `{ reason: "why", until: "2026-12-31" }`. It holds
   * through the end of `until` (UTC); after that day the refusals apply again, so a rollout that runs report-only for
   * a while has to renew it in review. Unset by default.
   */
  // reason: a nested options object with no shape class; the package's own shipped schema says it
  @Field(CSP_OPTIONS_SCHEMA.shape.waiver)
  waiver?: CspWaiver;

  /** `connect-src` additions beyond the origins the runtime passes (the API gateway, realtime). */
  extraConnectSrc: string[] = [];

  /** `frame-src` additions, such as a captcha widget's origin. */
  extraFrameSrc: string[] = [];

  /** `img-src` additions, such as the media CDN; the document head also preconnects to them. */
  extraImgSrc: string[] = [];

  /**
   * Send `Content-Security-Policy-Report-Only`: violations are reported and nothing is blocked (`frame-ancestors`
   * included). A deployed environment refuses it unless `waiver` is set.
   */
  reportOnly = false;

  /**
   * Where browsers send CSP violation reports: an `https://` URL or an absolute path on the same origin
   * (`/csp-report`). Empty, the default, sends none. When set, the policy ends with `report-uri` and `report-to csp`
   * and every response carries `Reporting-Endpoints: csp="<endpoint>"`, so a violation of an enforced policy, and
   * every one while `reportOnly`, reaches the collector (STA-3979).
   */
  reportEndpoint = "";

  /** HSTS covers every subdomain of the host too. */
  hstsIncludeSubDomains = true;

  /** Ask to be in the browsers' HSTS preload list; only once every subdomain serves HTTPS. */
  hstsPreload = false;

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Outside dev and test (`isDeployedEnvironment`) `reportOnly` and a short HSTS
   * max-age fail boot.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[CspOptions, CSP_OPTIONS_SCHEMA]]);
