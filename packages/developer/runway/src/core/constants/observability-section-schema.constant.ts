/**
 * Stackra file contract:
 * Purpose: `OBSERVABILITY_SECTION_SCHEMA`, the root runway's `observability` block as a closed object, so a misspelt
 *          key fails `parseRunway` instead of passing silently. Beside logs, heartbeats (with the scheduled CI
 *          workflows that beat one, STA-2955), objectives (when they start, their window and each service's
 *          availability and latency targets), the status page and uptime (a status, keyword or install-path check),
 *          it holds the alerts figentra/infra sets in a product's account (`alerts`), where each severity goes
 *          (`notify`) and the production watch (`prodWatch`, STA-3695: the read-only Playwright config, the
 *          environments it watches, how often its timer runs and whether a deploy starts it).
 * Boundary: internal; validation only, with no defaults. infra-observability stays authoritative and parses the block
 *           with its own `OBSERVABILITY_SCHEMA` and defaults. It depends on @stackra/runway, so this mirrors its keys
 *           and value rules rather than import them; a key added there is added here in the same change.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0184; the Runway inventory of 2026-11-02 (static/ finding 1); STA-1976; STA-3695;
 *                     STA-2854 (objectives).
 */
import { z } from "zod";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** An https URL. */
const HTTPS_URL = z.string().regex(/^https:\/\/\S+$/, "Expected an https:// URL");

/** A kebab-case name. */
const KEBAB = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/, "Expected a kebab-case name");

/** A runway environment name. */
const ENVIRONMENT = z.enum(
  Object.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]],
);

/** How bad a firing alert is. */
const SEVERITY = z.enum(["critical", "warning", "info"]);

/** One metric alert; its direction (above or below the threshold) is fixed per alert. */
const ALERT = z
  .strictObject({
    enabled: z.boolean().optional(),
    threshold: z.number().min(0).optional(),
    window: z
      .string()
      .regex(/^[0-9]+m$/, "Expected minutes such as 5m")
      .optional(),
    severity: SEVERITY.optional(),
  })
  .optional();

/** One notification route: Better Stack on-call, an email, a Slack channel id or a Linear team key. */
const ROUTE = z
  .string()
  .regex(
    /^(?:oncall|email:[^\s@]+@[^\s@]+\.[^\s@]+|slack:[A-Z0-9]{9,12}|linear:[A-Z][A-Z0-9]{1,9})$/,
    "Expected oncall, email:<address>, slack:<channel id> or linear:<team key>",
  );

/** Observability, as infra-observability's `OBSERVABILITY_SCHEMA` reads it (ADR 0184). */
export const OBSERVABILITY_SECTION_SCHEMA = z.strictObject({
  logs: z
    .strictObject({
      hotDays: z.int().min(1).optional(),
      coldMonths: z.int().min(0).optional(),
      coldStore: z.enum(["s3"]).optional(),
    })
    .optional(),
  heartbeats: z
    .strictObject({
      crons: z.boolean().optional(),
      relays: z.boolean().optional(),
      workers: z.boolean().optional(),
      workflows: z
        .array(
          z.strictObject({
            name: KEBAB,
            workflow: z
              .string()
              .regex(
                /^[a-z0-9][a-z0-9._-]*\.ya?ml$/,
                "Expected a workflow file name such as ci.yml",
              ),
            periodSeconds: z.int().min(30),
            graceSeconds: z.int().min(0),
            secret: z
              .string()
              .regex(/^[A-Z][A-Z0-9_]*$/, "Expected a secret name such as HEARTBEAT_URL_CI"),
          }),
        )
        .optional(),
    })
    .optional(),
  slos: z
    .strictObject({
      startAt: z.enum(["first-paying-tenant"]).optional(),
      windowDays: z.int().min(7).max(90).optional(),
      objectives: z
        .array(
          z
            .strictObject({
              service: z.string().min(1),
              availability: z.number().gt(0).lt(100).optional(),
              latency: z
                .strictObject({
                  thresholdMs: z.int().positive(),
                  percent: z.number().gt(0).lt(100),
                })
                .optional(),
            })
            .refine(
              (objective) =>
                objective.availability !== undefined || objective.latency !== undefined,
              { message: "Declare availability, latency or both" },
            ),
        )
        .optional(),
    })
    .optional(),
  statusPage: z
    .strictObject({
      subdomain: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, "Expected a DNS label"),
      companyName: z.string().min(1),
      companyUrl: HTTPS_URL,
      timezone: z.string().min(1),
      customDomain: z.string().min(1).optional(),
      published: z.boolean(),
      environments: z.array(ENVIRONMENT).min(1),
    })
    .optional(),
  uptime: z
    .array(
      z.strictObject({
        name: KEBAB,
        url: HTTPS_URL,
        environment: ENVIRONMENT.optional(),
        checkFrequencySeconds: z.int().min(30).optional(),
        expectedStatusCodes: z.array(z.int().min(100).max(599)).min(1).optional(),
        keyword: z.string().min(1).optional(),
        package: z
          .string()
          .regex(
            /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
            "Expected an npm package name",
          )
          .optional(),
      }),
    )
    .optional(),
  alerts: z
    .strictObject({
      environments: z.array(ENVIRONMENT).min(1).optional(),
      errorRate: ALERT,
      latencyP95: ALERT,
      dbCpu: ALERT,
      dbConnections: ALERT,
      dbFreeStorage: ALERT,
      cacheMemory: ALERT,
      cacheEvictions: ALERT,
      budget: z
        .strictObject({
          enabled: z.boolean().optional(),
          forecastPercent: z.int().min(1).optional(),
          actualPercent: z.int().min(1).optional(),
        })
        .optional(),
    })
    .optional(),
  // The production watch (STA-3695): a read-only Playwright smoke of the live hosts on a timer and after each deploy.
  // `prodWatchPlan` applies the defaults (production, every 15 minutes, after each deploy).
  prodWatch: z
    .strictObject({
      config: z
        .string()
        .regex(
          /^(?!\/)(?!.*\.\.)\S+\.(?:ts|mts|js|mjs)$/,
          "Expected a repository-relative Playwright config such as apps/e2e/playwright.prod.config.ts",
        ),
      environments: z.array(ENVIRONMENT).min(1).optional(),
      everyMinutes: z.int().min(5).max(1440).optional(),
      afterDeploy: z.boolean().optional(),
    })
    .optional(),
  notify: z
    .strictObject({
      critical: z.array(ROUTE).optional(),
      warning: z.array(ROUTE).optional(),
      info: z.array(ROUTE).optional(),
    })
    .optional(),
});
