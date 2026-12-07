/**
 * Stackra file contract:
 * Purpose: `AgentSetupTarget`, the AI tools `stackra agents setup --target <tool>` prepares in a project, by their CLI
 *          id. What each one gets is `AGENT_SETUP_TARGETS` (an `AgentSetupTargetSpec` per tool).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941: sync writes each tool's project files
 *                     from `.agents/` where the tool's folder exists); STA-3624 (a non-interactive `agents setup`).
 */

/** The tools `stackra agents setup --target` takes, by their CLI id. */
export type AgentSetupTarget = "claude-code" | "opencode" | "cursor" | "codex";
