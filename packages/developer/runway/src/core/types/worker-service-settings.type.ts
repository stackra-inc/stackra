/**
 * Stackra file contract:
 * Purpose: `WorkerServiceSettings`, the parsed `service` block of a generated Workers service member: the type of
 *          `WORKER_SERVICE_SETTINGS_SCHEMA` after its defaults.
 * Boundary: a type only, derived from the schema.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import type { z } from "zod";

import type { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";

/** The settings of a generated Workers service. */
export type WorkerServiceSettings = z.output<typeof WORKER_SERVICE_SETTINGS_SCHEMA>;
