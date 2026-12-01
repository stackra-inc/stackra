/**
 * Stackra file contract:
 * Purpose: `projectsTo(agent, assistant, models)`, whether an agent goes to an assistant: its `assistants` list names
 *          it (or it has none), and the models file maps its tier for that assistant (or it has no tier).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0282; STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { AgentSource } from "#core/types/agent-source.type";
import type { ModelMap } from "#core/types/model-map.type";

/**
 * Whether it does.
 *
 * @param agent - the agent.
 * @param assistant - the assistant's key.
 * @param models - the models file, when there is one.
 * @returns true when the agent is projected there.
 * @example
 * projectsTo({ name: "a", description: "d", mode: "subagent", reviewer: false }, "opencode", undefined); // true
 */
export function projectsTo(
  agent: AgentSource,
  assistant: string,
  models: ModelMap | undefined,
): boolean {
  return (
    (!agent.assistants || agent.assistants.includes(assistant)) &&
    (agent.tier === undefined ||
      (models !== undefined && agent.tier in (models.assistants[assistant] ?? {})))
  );
}
