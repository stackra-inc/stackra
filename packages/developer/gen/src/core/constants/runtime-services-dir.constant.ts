/**
 * Stackra file contract:
 * Purpose: `RUNTIME_SERVICES_DIR`, the folder under the runtime root that holds each service's generated engine files.
 * Boundary: a constant only; read by the experimental runtime-folder planner and writer, never by a default gen run.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269; the 2026-12-04 loop 1
 *                     plan, step 7 and item A2.
 */

/**
 * The folder under the runtime root that holds each service's generated engine files (`services/<service>/`). It is a
 * plain, non-dot name, because the engine skips dot folders when it discovers services and when it watches files.
 */
export const RUNTIME_SERVICES_DIR = "services";
