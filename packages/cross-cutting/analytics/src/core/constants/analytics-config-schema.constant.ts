/**
 * Stackra file contract:
 * Purpose: `ANALYTICS_CONFIG_SCHEMA`, the zod schema this package ships for `AnalyticsConfig` (exported as
 *          `AnalyticsConfig$`): the driver, the consent category that gates delivery, the bound of the pre-consent
 *          queue, the auto-capture switches (page or screen views and `data-track` clicks; web vitals
 *          and replay are `TelemetryConfig`'s only, stackra-409), the ingest origin, the deny list, the PostHog key
 *          and host, the PostHog private API host, project id and personal API key a server erasure deletes a person
 *          with (STA-1582), the identity driver, cookie name and
 *          lifetime (identity stitching), and the delivery engine: flush size and window, bounded retry, buffer bound,
 *          sampling (global and per event) and the offline queue; and the destinations (stackra-407): named driver
 *          instances (`drivers`) and the destination list, each with its own gating category and event routing; and
 *          the ad pixel (stackra-412): the conversions the `ad-pixel` driver fires and the `AdPixel` driver; and the
 *          outbound timeouts of the two vendor drivers (`posthogTimeout`, `relayTimeout`, ADR 0260 amendment 2026-12-09).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default and there is no object-level
 *           refinement, so `.parse({})` gives the full defaults and a member's generated `AnalyticsConfig$` extends it
 *           (`AnalyticsConfig$.shape.driver.unwrap().default(...)`). The rules sit on the fields: the gating category
 *           is never `necessary` (that would send without asking), the queue holds 0 to 1,000 events, the ingest
 *           origin is empty or an http(s) URL, and both PostHog hosts are http(s) URLs. The driver names are the shipped drivers;
 *           the identity cookie name is a cookie token and the identity lives 1 to 400 days; sample rates are
 *           between 0 and 1; `default` is not a `drivers` key (it names the `driver` instance) and a destination's
 *           category is never `necessary`, each driver instance listed once; each conversion event is listed once. The defaults equal
 *           `AnalyticsOptions`' initializers (tested).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0298 (decisions 1 and 5); ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { ConsentCategory } from "@stackra/consent";
import { type Duration, Enum } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

import { ANALYTICS_DEFAULT_DESTINATION } from "#core/constants/analytics-default-destination.constant";

/**
 * A consent category an optional send may be gated by: never `necessary`. The check returns a plain boolean, not a type
 * predicate, so the output stays `ConsentCategory`, the type `AnalyticsDestination` and `consentCategory` state, and
 * the generated `X$Check` holds (STA-1605).
 */
const GATING_CATEGORY = z
  .enum(Enum.values(ConsentCategory))
  .refine((category): boolean => category !== ConsentCategory.Necessary, {
    message: "Analytics is gated by an optional consent category, never `necessary`",
  });

/** The shipped analytics driver names. */
const DRIVER = z.enum(["none", "memory", "posthog", "relay", "ad-pixel"]);

/** One destination: a driver instance, its own gating category and its event routing. */
const DESTINATION = z.object({
  driver: z.string().min(1),
  category: GATING_CATEGORY,
  // Optional, as `AnalyticsDestination` states them (absent takes every event), so the generated `X$Check` holds
  // (STA-1605).
  include: z.array(z.string().min(1)).exactOptional(),
  exclude: z.array(z.string().min(1)).exactOptional(),
});

/** One conversion the `ad-pixel` driver fires: the analytics event, the conversion name and the dedup id property. */
const CONVERSION = z.object({
  event: z.string().min(1),
  name: z.string().min(1),
  ref: z.string().min(1).optional(),
});

/**
 * An outbound call timeout: a `Duration` above zero and at most five minutes (`isOutboundTimeout`), so a wrong value
 * fails at boot. Ten seconds by default (`OUTBOUND_DEFAULTS.timeout`): a batch of events is small, and the client's
 * delivery engine retries a batch that fails or times out.
 */
const OUTBOUND_TIMEOUT = (field: string) =>
  z
    .custom<Duration>(isOutboundTimeout, {
      message: `${field} is a Duration above zero and up to 5 minutes, such as PT10S`,
    })
    .default(OUTBOUND_DEFAULTS.timeout);

/** An RFC 6265 cookie-name token: no separators, spaces or controls. */
const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

// shortcut: authored until gen compiles this package's AnalyticsOptions into #stackra/schemas; replace with STA-339.
/** The shipped `AnalyticsConfig$`. */
export const ANALYTICS_CONFIG_SCHEMA = z.object({
  driver: DRIVER.default("none"),
  consentCategory: GATING_CATEGORY.default(ConsentCategory.Analytics),
  drivers: z
    .record(
      z
        .string()
        .min(1)
        .refine((name) => name !== ANALYTICS_DEFAULT_DESTINATION, {
          message: "`default` names the `driver` instance; pick another instance name",
        }),
      DRIVER,
    )
    .default(() => ({})),
  destinations: z
    .array(DESTINATION)
    .refine((list) => new Set(list.map((entry) => entry.driver)).size === list.length, {
      message: "Each driver instance is one destination; list it once",
    })
    .default(() => []),
  queueLimit: z.number().int().min(0).max(1000).default(100),
  autocapturePageviews: z.boolean().default(false),
  autocaptureClicks: z.boolean().default(false),
  cookieless: z.boolean().default(true),
  ingestOrigin: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).default(""),
  denyProperties: z.array(z.string().min(1)).default(() => []),
  posthogKey: z.string().nullable().default(null),
  posthogHost: z.url({ protocol: /^https?$/ }).default("https://eu.i.posthog.com"),
  posthogApiHost: z.url({ protocol: /^https?$/ }).default("https://eu.posthog.com"),
  posthogProjectId: z.string().default(""),
  posthogPersonalApiKey: z.string().default(""),
  posthogTimeout: OUTBOUND_TIMEOUT("posthogTimeout"),
  relayTimeout: OUTBOUND_TIMEOUT("relayTimeout"),
  identityDriver: z.enum(["memory", "cookie", "storage"]).default("memory"),
  identityCookieName: z.string().regex(COOKIE_NAME).default("stk_aid"),
  identityExpiryDays: z.number().int().min(1).max(400).default(365),
  flushAt: z.number().int().min(1).max(100).default(20),
  flushIntervalMs: z.number().int().min(0).max(60_000).default(5000),
  retryAttempts: z.number().int().min(0).max(10).default(3),
  retryBaseMs: z.number().int().min(100).max(60_000).default(1000),
  retryMaxMs: z.number().int().min(1000).max(600_000).default(30_000),
  bufferLimit: z.number().int().min(1).max(10_000).default(1000),
  sampleRate: z.number().min(0).max(1).default(1),
  sampleRates: z.record(z.string().min(1), z.number().min(0).max(1)).default(() => ({})),
  offlineDriver: z.enum(["none", "memory", "storage"]).default("none"),
  offlineLimit: z.number().int().min(0).max(5000).default(500),
  conversions: z
    .array(CONVERSION)
    .refine((list) => new Set(list.map((entry) => entry.event)).size === list.length, {
      message: "Each analytics event is one conversion; list it once",
    })
    .default(() => []),
  adPixelDriver: z.enum(["none"]).default("none"),
});
