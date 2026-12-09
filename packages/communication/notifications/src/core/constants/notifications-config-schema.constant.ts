/**
 * Stackra file contract:
 * Purpose: `NOTIFICATIONS_CONFIG_SCHEMA`, the zod schema this package ships for `NotificationsConfig` (exported as
 *          `NotificationsConfig$`): the `Notifier` driver (`memory` or `notifications`) and the `notifications`
 *          driver's built-in target (`messages` or `delivery`) and language source (`localeDriver`: `identity` or
 *          `default_locale`, STA-3601), the pack's mandatory categories, the unsubscribe endpoint (https or empty)
 *          and key, and the `app_services` mail driver's base address (http or https, or empty), mail kind
 *          (snake_case) and time limit (1 to 60 seconds), and the `webPushTimeout` the `device` push driver gives a
 *          browser's push service (a `Duration` up to five minutes, 10 seconds by default).
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `NotificationsConfig$` extends it. The defaults equal
 *           `NotificationsOptions`' initializers (tested).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0266 (decision 5: config picks the
 *                     driver); ADR 0422 (as amended by STA-1235); ACA-539, STA-964 (mandatory categories);
 *                     stackra-218 (unsubscribe); STA-3601 (the language source); STA-3635 (the app-services mail
 *                     driver); ADR 0260 (amendment 2026-12-09, STA-3923: `webPushTimeout`).
 */
import type { Duration } from "@stackra/contracts";
import { isOutboundTimeout, OUTBOUND_DEFAULTS } from "@stackra/transport";
import { z } from "zod";

// shortcut: authored until gen compiles this package's NotificationsOptions into #stackra/schemas; replace with STA-339.
/** The shipped `NotificationsConfig$`. */
export const NOTIFICATIONS_CONFIG_SCHEMA = z.object({
  driver: z.enum(["memory", "notifications"]).default("memory"),
  target: z.enum(["messages", "delivery"]).default("messages"),
  localeDriver: z.enum(["identity", "default_locale"]).default("identity"),
  mandatoryCategories: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)).default([]),
  unsubscribeUrl: z
    .string()
    .regex(/^(https:\/\/\S+)?$/)
    .default(""),
  unsubscribeKey: z.string().default(""),
  webPushVapidSubject: z
    .string()
    .regex(/^((mailto:|https:\/\/)\S+)?$/)
    .default(""),
  appServicesUrl: z
    .string()
    .regex(/^(https?:\/\/\S+)?$/)
    .default(""),
  appServicesMailKind: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .default("notification"),
  appServicesTimeoutMs: z.number().int().min(1000).max(60_000).default(10_000),
  webPushTimeout: z
    .custom<Duration>(isOutboundTimeout, {
      message: "webPushTimeout is a Duration above zero, at most 5 minutes",
    })
    .default(OUTBOUND_DEFAULTS.timeout),
});
