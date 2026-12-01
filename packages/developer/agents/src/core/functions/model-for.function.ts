/**
 * Stackra file contract:
 * Purpose: `modelFor(agent, assistant, models)`, the model an assistant runs an agent on: the agent's own `model`
 *          (Claude Code takes an alias or an `anthropic/…` id; OpenCode a `provider/model` id), else its tier's model in
 *          `.agents/models.yaml`; undefined for the assistant's default.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0282; STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { AgentSource } from "#core/types/agent-source.type";
import type { ModelMap } from "#core/types/model-map.type";

/** The neutral aliases Claude Code takes as they are. */
const CLAUDE_ALIASES = new Set(["opus", "sonnet", "haiku", "inherit"]);

/**
 * The model id.
 *
 * @param agent - the agent.
 * @param assistant - `claude` or `opencode`.
 * @param models - the models file, when there is one.
 * @returns the model, or undefined for the default.
 * @example
 * modelFor({ name: "a", description: "d", mode: "subagent", reviewer: false, tier: "lead" }, "claude", models); // "opus"
 */
export function modelFor(
  agent: AgentSource,
  assistant: "claude" | "opencode",
  models: ModelMap | undefined,
): string | undefined {
  if (agent.model !== undefined) {
    if (assistant === "claude") {
      if (CLAUDE_ALIASES.has(agent.model)) return agent.model;
      const [provider, ...rest] = agent.model.split("/");
      return provider === "anthropic" && rest.length > 0 ? rest.join("/") : undefined;
    }
    return agent.model.includes("/") ? agent.model : undefined;
  }
  return agent.tier === undefined
    ? undefined
    : (models?.assistants[assistant]?.[agent.tier] ?? undefined);
}
