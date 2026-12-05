/**
 * Stackra file contract:
 * Purpose: `RUNTIME_SOURCES_DIR`, the folder under the runtime root that holds each member's source copy.
 * Boundary: a constant only; read by the experimental runtime-folder planner and writer, never by a default gen run.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269; the 2026-12-04 loop 1
 *                     plan, step 7 and item A2.
 */

/** The folder under the runtime root that holds each member's source copy (`src/<member>/`), also a non-dot name. */
export const RUNTIME_SOURCES_DIR = "src";
