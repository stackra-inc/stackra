/**
 * Stackra file contract:
 * Purpose: `AgentSetupSeed`, one file a tool needs that `stackra agents sync` does not render, as `stackra agents
 *          setup` writes it: where, how it is made, which files already do its job, and whether it needs `.mcp.yaml`.
 *          A seed is written once and never overwritten.
 * Boundary: type only; the values live in `AGENT_SETUP_TARGETS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); STA-3624.
 */
import type { AgentSetupSeedKind } from "#core/types/agent-setup-seed-kind.type";

/** One file a tool needs that `stackra agents sync` does not render. */
export type AgentSetupSeed = {
  /** The repository-relative path written. */
  readonly path: string;

  /** How its content is made. */
  readonly kind: AgentSetupSeedKind;

  /**
   * Repository-relative paths any one of which means the tool already has this file's job done (OpenCode reads
   * `opencode.jsonc` as well as `opencode.json`), so nothing is written. The seed's own `path` always counts.
   */
  readonly satisfiedBy: readonly string[];

  /** Written only when `.mcp.yaml` exists: an MCP config with no server in it is not worth a file. */
  readonly needsMcp: boolean;
};
