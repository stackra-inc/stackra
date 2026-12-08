/**
 * Stackra file contract:
 * Purpose: `ComposeBuildFacts`, a build folder's facts as Runway reads them (`BUILD_FACTS_SCHEMA`'s output): the group's
 *          services, databases, topics, crons, the secret names its code reads and its migrate command.
 * Boundary: type only, inferred from the schema so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1 plan, step 10.
 */
import type { z } from "zod";

import type { BUILD_FACTS_SCHEMA } from "#core/constants/build-facts-schema.constant";

/** The facts of one build folder. */
export type ComposeBuildFacts = z.output<typeof BUILD_FACTS_SCHEMA>;
