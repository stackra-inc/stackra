/**
 * Stackra file contract:
 * Purpose: `WorkerGatewaySettings`, the parsed `targets.cloudflare-workers.gateway` block: the type of
 *          `WORKER_GATEWAY_SETTINGS_SCHEMA` after its defaults.
 * Boundary: a type only, derived from the schema.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { z } from "zod";

import type { WORKER_GATEWAY_SETTINGS_SCHEMA } from "#core/constants/worker-gateway-settings-schema.constant";

/** The settings of a product's API gateway on Workers. */
export type WorkerGatewaySettings = z.output<typeof WORKER_GATEWAY_SETTINGS_SCHEMA>;
