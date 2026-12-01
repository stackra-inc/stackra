/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/agents until `stackra gen` writes the entry barrels
 *          (STA-339): the repository runners (`runSpecGate`, `runSpecTrace`, `syncAgents`), the configuration loader
 *          and the spec-folder resolver.
 * Boundary: names each re-export and declares nothing. Node only: it reads files and runs git. Imports `.` internals one
 *           way (ADR 0294 decision 15); exports none of `.`'s symbols.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-2941.
 */
export { AGENTS_CONFIG_FILE } from "#node/constants/agents-config-file.constant";
export { AGENTS_CONFIG_SCHEMA } from "#node/constants/agents-config-schema.constant";
export { AgentsConfigError } from "#node/errors/agents-config.error";
export { gitOutput } from "#node/functions/git-output.function";
export { loadAgentsConfig } from "#node/functions/load-agents-config.function";
export { readIf } from "#node/functions/read-if.function";
export { runSpecGate } from "#node/functions/run-spec-gate.function";
export { runSpecTrace } from "#node/functions/run-spec-trace.function";
export { specDir } from "#node/functions/spec-dir.function";
export { syncAgents } from "#node/functions/sync-agents.function";
export { testsText } from "#node/functions/tests-text.function";
export type { AgentsConfig } from "#node/types/agents-config.type";
export type { GateIo } from "#node/types/gate-io.type";
