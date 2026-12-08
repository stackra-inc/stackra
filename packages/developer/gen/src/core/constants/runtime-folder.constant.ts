/**
 * Stackra file contract:
 * Purpose: the names of the experimental runtime folder (STA-3269, the `.stackra/runtime` spike of loop 1, step 7):
 *          one engine app for the whole repository at `.stackra/runtime/`, holding each service's generated engine
 *          files under `services/<service>/` and a copy of each member's sources under `src/<member>/`, so two members
 *          that both use `#modules/*` each keep their own files and the engine's watcher sees every copy.
 * Boundary: constant strings only. Nothing in a default gen run reads them: only the experimental assembler
 *           (`experimentalAssembleRuntimeFolder`) does, and only when a caller asks for it, so existing apps keep the
 *           member-root layout of ADR 0091 (amendments of 2026-11-09 and 2026-11-10) unchanged.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); the 2026-12-04 loop 1 plan,
 *                     step 7 and item A2; questionnaire sections Z and X4 (stackra-example, 4 Dec).
 */

/** The runtime folder, relative to the repository root: the engine app's root. */
export const RUNTIME_FOLDER = ".stackra/runtime";
