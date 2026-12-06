/**
 * Stackra file contract:
 * Purpose: `WORKER_SETTINGS_SCHEMA`, the operational settings of one Cloudflare Worker that `runway.yaml` owns: its
 *          compatibility date and flags, `workers.dev` and Version URLs, observability, limits, source maps,
 *          dashboard-kept vars, its Custom Domains, its placement (Smart Placement or a region near its database,
 *          ADR 0542), Workers Logpush and its Tail Workers. Every key is optional, so the same shape types a preset, the repository's defaults and
 *          a member's own overrides; `WORKER_BASE` and `WORKER_PRESETS` fill the rest.
 * Boundary: internal; validation only, no defaults (the layers merge in `workerSettingsOf`). Code facts (name, main,
 *           bindings, crons) stay in the member's `wrangler.jsonc`, or for a generated service member are rendered from
 *           gen's facts (ADR 0542). `placement`, `logpush` and `tail_consumers` are refused in a `wrangler.jsonc` by
 *           repo-checks' `WRANGLER_OPERATIONAL_KEYS`, so this is their one home. Access arrives with the renderer (ADR
 *           0519 decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0519 (decision 1), ADR 0352; STA-1988; ADR 0542 (decision 9: placement near the database).
 */
import { z } from "zod";

import { COMPATIBILITY_DATE_SCHEMA } from "#core/constants/compatibility-date-schema.constant";

/** Workers Logs, traces, sampling and Issues. */
const OBSERVABILITY_SCHEMA = z.strictObject({
  logs: z.boolean().optional(),
  invocationLogs: z.boolean().optional(),
  traces: z.boolean().optional(),
  headSamplingRate: z.number().min(0).max(1).optional(),
  issues: z.boolean().optional(),
  redactQueryString: z.boolean().optional(),
});

/**
 * Where the Worker runs: Cloudflare's Smart Placement, or a cloud region near what it calls most (its database:
 * `aws:eu-central-1`). Unset, the Worker runs at the edge nearest each request.
 */
const PLACEMENT_SCHEMA = z.union([
  z.strictObject({ mode: z.literal("smart") }),
  z.strictObject({
    region: z
      .string()
      .regex(/^[a-z]+:[a-z0-9-]+$/, "Expected a cloud region such as aws:eu-central-1"),
  }),
]);

/** One Tail Worker that receives this Worker's events. */
const TAIL_CONSUMER_SCHEMA = z.strictObject({
  service: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, "Expected a Worker name"),
  environment: z.string().min(1).optional(),
});

/** The operational settings of one Worker. */
export const WORKER_SETTINGS_SCHEMA = z.strictObject({
  compatibilityDate: COMPATIBILITY_DATE_SCHEMA.optional(),
  compatibilityFlags: z.array(z.string().min(1)).optional(),
  workersDev: z.boolean().optional(),
  previewUrls: z.boolean().optional(),
  observability: OBSERVABILITY_SCHEMA.optional(),
  limits: z.strictObject({ cpuMs: z.int().positive() }).optional(),
  cache: z.boolean().optional(),
  uploadSourceMaps: z.boolean().optional(),
  keepVars: z.boolean().optional(),
  /** Hosts served as Workers Custom Domains, rendered as wrangler `routes` with `custom_domain: true` (ADR 0519). */
  customDomains: z
    .array(
      z
        .string()
        .regex(
          /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
          "Expected a host name such as env-sync.stackra.figentra.com",
        ),
    )
    .min(1)
    .optional(),
  /** Where the Worker runs (Smart Placement or a region near its database). */
  placement: PLACEMENT_SCHEMA.optional(),
  /** Whether Workers Logpush sends this Worker's trace events to the account's Logpush jobs. */
  logpush: z.boolean().optional(),
  /** The Tail Workers that receive this Worker's events. */
  tailConsumers: z.array(TAIL_CONSUMER_SCHEMA).min(1).optional(),
  /** Traffic steps of a production deploy, ascending and ending at 100; unset ships all at once. */
  rollout: z
    .array(z.int().min(1).max(100))
    .min(1)
    .refine(
      (steps) =>
        steps.at(-1) === 100 && steps.every((step, i) => i === 0 || step > (steps[i - 1] ?? 0)),
      "Expected ascending percentages ending at 100",
    )
    .optional(),
});
