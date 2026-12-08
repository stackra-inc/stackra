/**
 * Stackra file contract:
 * Purpose: `WORKER_BUILD_FACTS_SCHEMA`, Runway's check of `.stackra/worker/stackra-worker.json`, the facts gen writes
 *          for a Workers service (gen's `WorkerBuildFacts`): the entry module, compatibility flags, queues, Cron
 *          Triggers, Durable Object classes, the Hyperdrive database and its migrations, R2 buckets, KV namespaces,
 *          secret names, the HTTP routes (method, path, endpoint, anonymous; the API gateway's table, STA-3827), probe
 *          paths and version proof names.
 * Boundary: validation only, strict: an unknown key or another `version` is refused, so gen and Runway never drift
 *           silently (Runway never imports gen; the two shapes are held equal by a fixture both test). Names only: no
 *           id, no value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0519 (amended by 0542).
 */
import { z } from "zod";

/** A wrangler binding name. */
const BINDING = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE binding name");

/** A route path. */
const PATH = z.string().regex(/^\/[A-Za-z0-9/_.-]*$/, "Expected a path such as /healthz");

/** The facts of one Workers service. */
export const WORKER_BUILD_FACTS_SCHEMA = z.strictObject({
  version: z.literal(1),
  member: z.string().regex(/^[a-z][a-z0-9-]*$/),
  main: z.string().min(1),
  compatibilityFlags: z.array(z.string().min(1)),
  queues: z.array(
    z.strictObject({
      name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Expected a Cloudflare Queues name"),
      binding: BINDING,
      consume: z.boolean(),
      carries: z.enum(["jobs", "events"]),
    }),
  ),
  crons: z.array(z.strictObject({ cron: z.string().min(9), runs: z.string().min(1) })),
  durableObjects: z.array(
    z.strictObject({
      binding: BINDING,
      className: z.string().regex(/^[A-Z][A-Za-z0-9]*$/),
      from: z.string().min(1),
    }),
  ),
  database: z.strictObject({ binding: BINDING, migrations: z.string().min(1) }).optional(),
  buckets: z.array(z.strictObject({ binding: BINDING })),
  kv: z.array(z.strictObject({ binding: BINDING })),
  secrets: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/)),
  // The HTTP routes of the Worker's route table, which the product's API gateway routes by (STA-3827); optional, so
  // facts written before them still parse (`gatewayPlanOf` reads none as no route).
  routes: z
    .array(
      z.strictObject({
        method: z.string().regex(/^(?:[A-Z]+|\*)$/, "Expected an upper-case HTTP method or *"),
        path: z
          .string()
          .regex(/^\/[A-Za-z0-9/_.:*~-]*$/, "Expected a route path such as /app/notes/:id"),
        endpoint: z.string().min(1),
        anonymous: z.boolean(),
      }),
    )
    .optional(),
  probes: z.strictObject({ health: PATH, ready: PATH }),
  versionProof: z.strictObject({ binding: BINDING, header: z.string().min(1), route: PATH }),
});
