/**
 * Stackra file contract:
 * Purpose: `AGENT_SETUP_TARGETS`, the AI tools `stackra agents setup --target <tool>` prepares, as data: per tool the
 *          folder that switches `stackra agents sync` on for it and the files it needs that sync does not render.
 *          Claude Code and Codex need only their folder (sync writes `.claude/` agents, links, the settings floor and
 *          the guard, `CLAUDE.md` and `.mcp.json`; and `.codex/config.toml` from `.mcp.yaml`, with Codex reading
 *          `AGENTS.md` itself). Cursor also gets `.cursor/mcp.json` (sync writes only its rules). OpenCode also gets
 *          `opencode.json` (instructions and MCP servers) unless an `opencode.json` or `opencode.jsonc` is there, and
 *          the guard plugin unless a plugin already runs the guard.
 * Boundary: a frozen value. A new tool is a new entry here and, when it needs a new seed kind, a renderer; the command
 *           and `setupAgents` read only this table (configuration, not code).
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941); ADR 0293 (the guard every assistant
 *                     runs); STA-3624 (a non-interactive `agents setup` for agents' sandboxes).
 */
import type { AgentSetupTarget } from "#core/types/agent-setup-target.type";
import type { AgentSetupTargetSpec } from "#core/types/agent-setup-target-spec.type";

/** The tools `agents setup` prepares, by CLI id, in the order the command lists them. */
export const AGENT_SETUP_TARGETS: Readonly<Record<AgentSetupTarget, AgentSetupTargetSpec>> =
  Object.freeze({
    "claude-code": Object.freeze({
      label: "Claude Code",
      folder: ".claude",
      seeds: Object.freeze([]),
      syncs: ".claude/ agents and links, the settings floor and the guard, CLAUDE.md and .mcp.json",
    }),
    opencode: Object.freeze({
      label: "OpenCode",
      folder: ".opencode",
      seeds: Object.freeze([
        Object.freeze({
          path: "opencode.json",
          kind: "opencode-config",
          satisfiedBy: Object.freeze(["opencode.jsonc"]),
          needsMcp: false,
        }),
        Object.freeze({
          path: ".opencode/plugins/guard/index.mjs",
          kind: "opencode-guard-plugin",
          satisfiedBy: Object.freeze([]),
          needsMcp: false,
        }),
      ]),
      syncs: ".opencode/ agents and templates and the guard",
    }),
    cursor: Object.freeze({
      label: "Cursor",
      folder: ".cursor",
      seeds: Object.freeze([
        Object.freeze({
          path: ".cursor/mcp.json",
          kind: "cursor-mcp",
          satisfiedBy: Object.freeze([]),
          needsMcp: true,
        }),
      ]),
      syncs: ".cursor/rules/<rule>.mdc from .agents/rules/",
    }),
    codex: Object.freeze({
      label: "Codex",
      folder: ".codex",
      seeds: Object.freeze([]),
      syncs: ".codex/config.toml from .mcp.yaml (Codex reads AGENTS.md itself)",
    }),
  });
