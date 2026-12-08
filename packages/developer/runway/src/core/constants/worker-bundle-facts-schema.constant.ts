/**
 * Stackra file contract:
 * Purpose: `WORKER_BUNDLE_FACTS_SCHEMA`, the facts of a one-Worker app bundle (ADR 0542 amendment of 2026-12-08,
 *          STA-3622): the merged `WorkerBuildFacts` of every bundled service (one entry module, the union of their
 *          compatibility flags, queues, Cron Triggers, Durable Object classes, buckets, namespaces and secret names,
 *          one shared database binding) with the app's name in `member`, plus one row per service: its member key,
 *          folder, mount, the queues it consumes, the crons it runs, its migrations folder, the Durable Object classes
 *          its entry re-exports and its probes. Runway
 *          writes it beside the bundle entry (`.stackra/bundle/stackra-bundle.json`) for a host's build collector.
 * Boundary: validation only, strict like `WORKER_BUILD_FACTS_SCHEMA`, which it extends. Names only: no id, no value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2, amendment of 2026-12-08).
 */
import { z } from "zod";

import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";

/** A route path. */
const PATH = z.string().regex(/^\/[A-Za-z0-9/_.~-]*$/, "Expected a path such as /orders");

/** The facts of one bundle. */
export const WORKER_BUNDLE_FACTS_SCHEMA = WORKER_BUILD_FACTS_SCHEMA.extend({
  members: z
    .array(
      z.strictObject({
        member: z.string().regex(/^[a-z][a-z0-9-]*$/),
        folder: z.string().min(1),
        mount: PATH,
        consumes: z.array(z.string().min(1)),
        crons: z.array(z.string().min(9)),
        migrations: z.string().min(1).optional(),
        classes: z.array(z.string().regex(/^[A-Z][A-Za-z0-9]*$/)),
        probes: z.strictObject({ health: PATH, ready: PATH }),
      }),
    )
    .min(1),
});
