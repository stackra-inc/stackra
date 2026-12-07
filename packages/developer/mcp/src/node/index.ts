/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/mcp until `stackra gen` writes the entry barrels
 *          (STA-339): what `@stackra/cli` wires to `stackra mcp` (the local server), `stackra mcp sync` and
 *          `stackra agents check` (the `.mcp.json` render and drift check) and `stackra mcp exec` (the launcher), the
 *          server's own tool commands (`DEV_TOOL_COMMANDS`, which the CLI's tests hold to the CLI's kinds and phases)
 *          and the shapes of their structured results; and the design sources driver and board check behind the
 *          `design_*` tools (STA-3660), for a host that serves them from other roots or runs the board check as a gate.
 * Boundary: names each re-export and declares nothing. Node only: it reads files and starts processes. Imports `.`
 *           internals one way (ADR 0294 decision 15); exports none of `.`'s symbols. The stdio framing, the Encore
 *           client, the member reader, the output parsers and the default runner stay internal.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note; ADR 0282 (decisions 3, 5 and 10); R-29.
 */
export { DEV_TOOL_COMMANDS } from "#node/constants/dev-tool-commands.constant";
export { DesignSourceError } from "#node/design/errors/design-source.error";
export { checkBoards } from "#node/design/functions/check-boards.function";
export { nodeDesignSources } from "#node/design/functions/node-design-sources.function";
export type { BoardCheckOptions } from "#node/design/types/board-check-options.type";
export type { BoardCheckReport } from "#node/design/types/board-check-report.type";
export type { BoardFinding } from "#node/design/types/board-finding.type";
export type { DesignDocument } from "#node/design/types/design-document.type";
export type { DesignRule } from "#node/design/types/design-rule.type";
export type { DesignSources } from "#node/design/types/design-sources.type";
export type { DesignSourcesOptions } from "#node/design/types/design-sources-options.type";
export type { IconRegistries } from "#node/design/types/icon-registries.type";
export type { PackageLocation } from "#node/design/types/package-location.type";
export type { ThemeToken } from "#node/design/types/theme-token.type";
export type { ThemeTokens } from "#node/design/types/theme-tokens.type";
export type { UiComponent } from "#node/design/types/ui-component.type";
export type { UiContract } from "#node/design/types/ui-contract.type";
export type { UiProp } from "#node/design/types/ui-prop.type";
export type { UiUnregisteredPart } from "#node/design/types/ui-unregistered-part.type";
export { McpProtocolError } from "#node/errors/mcp-protocol.error";
export { checkMcpConfig } from "#node/functions/check-mcp-config.function";
export { execWithSecrets } from "#node/functions/exec-with-secrets.function";
export { readMcpConfig } from "#node/functions/read-mcp-config.function";
export { serveLocalMcp } from "#node/functions/serve-local-mcp.function";
export { syncMcpConfig } from "#node/functions/sync-mcp-config.function";
export type { CommandOutcome } from "#node/types/command-outcome.type";
export type { Diagnostic } from "#node/types/diagnostic.type";
export type { LocalTool } from "#node/types/local-tool.type";
export type { McpPeer } from "#node/types/mcp-peer.type";
export type { ServeLocalMcpOptions } from "#node/types/serve-local-mcp-options.type";
export type { StackraRunner } from "#node/types/stackra-runner.type";
export type { TestSummary } from "#node/types/test-summary.type";
export type { ToolRunResult } from "#node/types/tool-run-result.type";
