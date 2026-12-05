/**
 * Stackra file contract:
 * Purpose: `RUNTIME_KEPT_ENTRIES`, the runtime root's entries the engine owns, which the assembler never deletes.
 * Boundary: a constant only; read by the experimental runtime-folder planner and writer, never by a default gen run.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269; the 2026-12-04 loop 1
 *                     plan, step 7 and item A2.
 */

/**
 * Entries of the runtime root that belong to the engine or to the person's machine, never to the assembler: the
 * engine's local identity folder (`.encore/`, which names the local database container), its generated client types,
 * the `.gitignore` the engine edits, and the linked `node_modules`. The assembler never deletes one of them.
 */
export const RUNTIME_KEPT_ENTRIES: readonly string[] = [
  ".encore",
  "encore.gen",
  ".gitignore",
  "node_modules",
];
