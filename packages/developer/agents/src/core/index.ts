/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/agents until `stackra gen` writes the entry barrels (STA-339):
 *          the pure projection of `.agents/` sources into each AI tool's dialect, and the agent guard's delivery
 *          contract (where it goes, the hashes of the guards the kit shipped, the add-only settings merge). The spec
 *          rules of ADR 0502 (stage gate, tasks lint, tiers, lanes, trace, drift) left with the spec gate (owner's
 *          ruling of 2026-12-04).
 * Boundary: names each re-export and declares nothing; isomorphic, no `node:` import.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-2941; the owner's ruling of
 *                     2026-12-04 that Flow and the spec gate are retired.
 */
export { AGENT_ASSISTANTS } from "#core/constants/agent-assistants.constant";
export { AGENT_KEYS } from "#core/constants/agent-keys.constant";
export { CLAUDE_MD } from "#core/constants/claude-md.constant";
export { GENERATED_BY } from "#core/constants/generated-by.constant";
export { GUARD_SHA256 } from "#core/constants/guard-sha256.constant";
export { GUARD_TARGET } from "#core/constants/guard-target.constant";
export { OPENCODE_TOOL_ACTIONS } from "#core/constants/opencode-tool-actions.constant";
export { SHIPPED_GUARD_SHA256 } from "#core/constants/shipped-guard-sha256.constant";
export { agentOf } from "#core/functions/agent-of.function";
export { codexConfig } from "#core/functions/codex-config.function";
export { cursorRule } from "#core/functions/cursor-rule.function";
export { generatedMarker } from "#core/functions/generated-marker.function";
export { importsOnlyAgentsMd } from "#core/functions/imports-only-agents-md.function";
export { mergeClaudeSettings } from "#core/functions/merge-claude-settings.function";
export { modelFor } from "#core/functions/model-for.function";
export { modelMapOf } from "#core/functions/model-map-of.function";
export { parseFrontMatter } from "#core/functions/parse-front-matter.function";
export { projectsTo } from "#core/functions/projects-to.function";
export { renderAgent } from "#core/functions/render-agent.function";
export { reviewerModule } from "#core/functions/reviewer-module.function";
export type { AgentProjection } from "#core/types/agent-projection.type";
export type { AgentSource } from "#core/types/agent-source.type";
export type { ClaudeHook } from "#core/types/claude-hook.type";
export type { ClaudeHookGroup } from "#core/types/claude-hook-group.type";
export type { ClaudeSettings } from "#core/types/claude-settings.type";
export type { ClaudeSettingsFloor } from "#core/types/claude-settings-floor.type";
export type { ClaudeSettingsMerge } from "#core/types/claude-settings-merge.type";
export type { ModelMap } from "#core/types/model-map.type";
