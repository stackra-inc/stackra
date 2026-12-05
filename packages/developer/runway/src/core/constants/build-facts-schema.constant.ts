/**
 * Stackra file contract:
 * Purpose: `BUILD_FACTS_SCHEMA`, the shape of a build folder's facts file (`.stackra/build/<group>/stackra-build.json`)
 *          as Runway reads it (loop 1 step 10, STA-3273): version 1, the group, the exact engine version, the services,
 *          each database with its migrations folder, each topic with its subscriptions, each cron, each secret name
 *          the code reads, and the migrate command. Gen's exporter writes the file (its `BuildFolderFacts` type); Runway
 *          checks it here, so the two packages share the shape and neither imports the other.
 * Boundary: a zod schema; names and relative paths only (ADR 0173). A file that fails it is refused by the Compose
 *           commands with the paths that failed, never half-read.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1 plan, step 10.
 */
import { z } from "zod";

/** A lower-case engine resource name (service, database, topic, subscription or cron). */
const NAME = z.string().regex(/^[a-z][\da-z_-]*$/, "Expected a lower-case resource name");

/** The facts file, version 1. */
export const BUILD_FACTS_SCHEMA = z.strictObject({
  version: z.literal(1),
  group: z.string().regex(/^[a-z][\da-z-]*$/, "Expected a lower-case group name"),
  engine: z.string().regex(/^\d+\.\d+\.\d+$/, "Expected an exact x.y.z engine version"),
  services: z.array(NAME).min(1, "A build folder hosts at least one service"),
  databases: z.array(
    z.strictObject({
      name: NAME,
      service: NAME,
      migrations: z
        .string()
        .regex(/^[\w./-]+$/, "Expected a relative folder")
        .refine((path) => !path.split("/").includes(".."), "A migrations folder stays inside")
        .optional(),
    }),
  ),
  topics: z.array(z.strictObject({ name: NAME, subscriptions: z.array(NAME) })),
  crons: z.array(z.strictObject({ name: NAME, service: NAME })),
  secrets: z.array(z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE name")),
  migrate: z.array(z.string().min(1)).min(1).optional(),
});
