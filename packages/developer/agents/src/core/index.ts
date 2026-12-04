/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/agents until `stackra gen` writes the entry barrels (STA-339):
 *          the pure projection of `.agents/` sources into each AI tool's dialect. The spec rules of ADR 0502 (stage
 *          gate, tasks lint, tiers, lanes, trace, drift) left with the spec gate (owner's ruling of 2026-12-04).
 * Boundary: names each re-export and declares nothing; isomorphic, no `node:` import.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-2941; the owner's ruling of
 *                     2026-12-04 that Flow and the spec gate are retired.
 */
export { AGENT_ASSISTANTS } from "#core/constants/agent-assistants.constant";
export { AGENT_KEYS } from "#core/constants/agent-keys.constant";
export { CLAUDE_MD } from "#core/constants/claude-md.constant";
export { GENERATED_BY } from "#core/constants/generated-by.constant";
export { OPENCODE_TOOL_ACTIONS } from "#core/constants/opencode-tool-actions.constant";
export { agentOf } from "#core/functions/agent-of.function";
export { codexConfig } from "#core/functions/codex-config.function";
export { cursorRule } from "#core/functions/cursor-rule.function";
export { generatedMarker } from "#core/functions/generated-marker.function";
export { modelFor } from "#core/functions/model-for.function";
export { modelMapOf } from "#core/functions/model-map-of.function";
export { parseFrontMatter } from "#core/functions/parse-front-matter.function";
export { projectsTo } from "#core/functions/projects-to.function";
export { renderAgent } from "#core/functions/render-agent.function";
export { reviewerModule } from "#core/functions/reviewer-module.function";
export type { AgentProjection } from "#core/types/agent-projection.type";
export type { AgentSource } from "#core/types/agent-source.type";
export type { ModelMap } from "#core/types/model-map.type";
