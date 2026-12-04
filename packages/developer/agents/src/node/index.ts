/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/agents until `stackra gen` writes the entry barrels
 *          (STA-339): `syncAgents`, which writes every AI tool's files from `.agents/`. The spec gate and trace runners,
 *          their configuration loader and the spec-folder resolver left with the spec gate (owner's ruling of
 *          2026-12-04).
 * Boundary: names each re-export and declares nothing. Node only: it reads and writes files. Imports `.` internals one
 *           way (ADR 0294 decision 15); exports none of `.`'s symbols.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-2941; the owner's ruling of
 *                     2026-12-04 that Flow and the spec gate are retired.
 */
export { syncAgents } from "#node/functions/sync-agents.function";
