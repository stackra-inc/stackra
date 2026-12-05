/**
 * Stackra file contract:
 * Purpose: `RUNTIME_DOT_STACKRA`, what a member's `.stackra/` folder is called inside its runtime copy.
 * Boundary: a constant only; read by the experimental runtime-folder planner and writer, never by a default gen run.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269; the 2026-12-04 loop 1
 *                     plan, step 7 and item A2.
 */

/**
 * What a member's `.stackra/` folder is called inside its copy. The copy renames it to a non-dot name so the engine's
 * watcher, which skips dot folders, reloads when the generated entry or wiring changes.
 */
export const RUNTIME_DOT_STACKRA = "_stackra";
