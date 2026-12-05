/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/mcp until `stackra gen` writes the entry barrels
 *          (STA-339): what `@stackra/cli` wires to `stackra mcp` (the local server), `stackra mcp sync` and
 *          `stackra agents check` (the `.mcp.json` render and drift check) and `stackra mcp exec` (the launcher), and
 *          `LocalRefusal`, the row shape of gen's refusal catalogue the server takes (STA-3294); and the generators
 *          (`runGenerator`, its input schemas, its text and types) that the `generate_*` tools and `stackra make`
 *          share (STA-3294 question 7).
 * Boundary: names each re-export and declares nothing. Node only: it reads files and starts processes. Imports `.`
 *           internals one way (ADR 0294 decision 15); exports none of `.`'s symbols. The stdio framing, the Encore
 *           client, the manifest reader and the default runner stay internal.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note; ADR 0282 (decisions 3, 5 and 10); R-29.
 */
export { GENERATOR_INPUTS } from "#node/constants/generator-inputs.constant";
export { McpProtocolError } from "#node/errors/mcp-protocol.error";
export { checkMcpConfig } from "#node/functions/check-mcp-config.function";
export { execWithSecrets } from "#node/functions/exec-with-secrets.function";
export { generatorText } from "#node/functions/generator-text.function";
export { readMcpConfig } from "#node/functions/read-mcp-config.function";
export { runGenerator } from "#node/functions/run-generator.function";
export { serveLocalMcp } from "#node/functions/serve-local-mcp.function";
export { syncMcpConfig } from "#node/functions/sync-mcp-config.function";
export type { CommandOutcome } from "#node/types/command-outcome.type";
export type { GeneratedFile } from "#node/types/generated-file.type";
export type { GeneratorInput } from "#node/types/generator-input.type";
export type { GeneratorKind } from "#node/types/generator-kind.type";
export type { GeneratorOptions } from "#node/types/generator-options.type";
export type { GeneratorResult } from "#node/types/generator-result.type";
export type { LocalRefusal } from "#node/types/local-refusal.type";
export type { LocalTool } from "#node/types/local-tool.type";
export type { McpPeer } from "#node/types/mcp-peer.type";
export type { ServeLocalMcpOptions } from "#node/types/serve-local-mcp-options.type";
export type { StackraRunner } from "#node/types/stackra-runner.type";
