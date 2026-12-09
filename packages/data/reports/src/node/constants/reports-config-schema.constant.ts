/**
 * Stackra file contract:
 * Purpose: `REPORTS_CONFIG_SCHEMA`, the zod schema of the report runner's configuration (`ReportsConfig$`): the page
 *          size when a request names none, the row cap (the most groups one run reads), the statement timeout and
 *          whether runs go to the read replica, the report engine runs execute on (`postgres`), and the product
 *          analytics driver (`posthog`) with the PostHog project it queries, and the forecaster driver (`http`, or
 *          `memory`) with the forecast service it calls. The forecast service and PostHog each have a `timeout`: how long
 *          one call waits for the response headers (ADR 0260 amendment 2026-12-09, STA-3923).
 * Boundary: the stand-in for what gen will write for this package. Defaults only; a host or runway layer overrides them.
 * Runtime: isomorphic
 * Governing contract: ADR 0363 (configuration, not code); ADR 0470 (decision 3: replica by default, timeout, row cap;
 *                     decision 8: the engine is configuration); ADR 0163 (decision 5 as amended 2026-10-28); ADR 0173 (a
 *                     credential is a secret name, never a value); ADR 0492 (decision 8); ADR 0260 (amendment
 *                     2026-12-09, STA-3923: an outbound timeout from configuration).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";
import { z } from "zod";

import { FORECASTER_DRIVERS } from "#node/constants/forecaster-drivers.constant";
import { PRODUCT_ANALYTICS_DRIVERS } from "#node/constants/product-analytics-drivers.constant";
import { REPORT_ENGINES } from "#node/constants/report-engines.constant";

/** A duration in either form, stored canonical. */
const DURATION = z.string().transform((text, context): Duration => {
  try {
    return Duration.parse(text);
  } catch {
    context.addIssue({
      code: "custom",
      message: `"${text}" is not a duration such as PT30S or 30s`,
    });
    return z.NEVER;
  }
});

/**
 * A call timeout: a `Duration` above zero and at most five minutes (`isOutboundTimeout`), so a wrong value fails at
 * boot.
 */
const timeout = (fallback: Duration) =>
  z
    .custom<Duration>(isOutboundTimeout, {
      message: "timeout is a Duration above zero and up to 5 minutes, such as PT30S",
    })
    .default(fallback);

/**
 * How long one call to the forecast service or PostHog's query API waits: 30 seconds, above the 10 of an ordinary
 * call, because both compute over a whole range or a batch of series before they answer. It matches the 30 seconds a
 * report run's statement timeout gets, so a report and its product-analytics sibling give up together.
 */
const COMPUTE_TIMEOUT = Duration.seconds(30);

/** The shipped `ReportsConfig$`. */
export const REPORTS_CONFIG_SCHEMA = z.object({
  pageSize: z.number().int().min(1).max(10_000).default(100),
  maxRows: z.number().int().min(1).max(100_000).default(10_000),
  timeout: DURATION.default(Duration.seconds(30)),
  replica: z.boolean().default(true),
  engine: z.enum(REPORT_ENGINES).default("postgres"),
  productAnalytics: z.enum(PRODUCT_ANALYTICS_DRIVERS).default("posthog"),
  forecaster: z.enum(FORECASTER_DRIVERS).default("http"),
  forecast: z
    .object({
      baseUrl: z.url().nullable().default(null),
      tokenSecret: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .nullable()
        .default(null),
      timeout: timeout(COMPUTE_TIMEOUT),
    })
    .default(() => ({ baseUrl: null, tokenSecret: null, timeout: COMPUTE_TIMEOUT })),
  posthog: z
    .object({
      host: z.url().default("https://eu.posthog.com"),
      projectId: z
        .string()
        .regex(/^[0-9]+$/)
        .nullable()
        .default(null),
      keySecret: z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .nullable()
        .default(null),
      scopeProperty: z
        .string()
        .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/)
        .nullable()
        .default("scope_id"),
      timeout: timeout(COMPUTE_TIMEOUT),
    })
    .default(() => ({
      host: "https://eu.posthog.com",
      projectId: null,
      keySecret: null,
      scopeProperty: "scope_id",
      timeout: COMPUTE_TIMEOUT,
    })),
});
