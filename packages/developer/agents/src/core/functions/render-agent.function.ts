/**
 * Stackra file contract:
 * Purpose: `renderAgent(assistant, agent, body, models, sourceRel)`, one agent in an assistant's own dialect: Claude
 *          Code's front matter (name, description, tools, model, skills) or OpenCode's (description, mode, model and
 *          permissions, derived from the tools when the agent sets none: a missing tool's action is denied), then the
 *          generated marker and the body.
 * Boundary: pure; deterministic, so `stackra agents check` compares bytes.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); ADR 0293; STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { OPENCODE_TOOL_ACTIONS } from "#core/constants/opencode-tool-actions.constant";
import { generatedMarker } from "#core/functions/generated-marker.function";
import { modelFor } from "#core/functions/model-for.function";
import type { AgentSource } from "#core/types/agent-source.type";
import type { ModelMap } from "#core/types/model-map.type";

/** `value` as a deterministic YAML scalar. */
const yamlScalar = (value: unknown): string =>
  typeof value === "boolean" || typeof value === "number"
    ? String(value)
    : `"${String(value)
        .replaceAll("\\", "\\\\")
        .replaceAll('"', String.raw`\"`)
        .replaceAll(/\r?\n/g, " ")}"`;

/** Claude Code's front matter lines. */
const claude = (agent: AgentSource, models: ModelMap | undefined): string[] => {
  const model = modelFor(agent, "claude", models);
  return [
    `name: ${agent.name}`,
    `description: ${yamlScalar(agent.description)}`,
    ...(agent.tools ? [`tools: ${agent.tools.join(", ")}`] : []),
    ...(model ? [`model: ${model}`] : []),
    ...(agent.skills?.length ? ["skills:", ...agent.skills.map((s) => `  - ${s}`)] : []),
  ];
};

/** OpenCode's front matter lines. */
const opencode = (agent: AgentSource, models: ModelMap | undefined): string[] => {
  const model = modelFor(agent, "opencode", models);
  // A full grant adds nothing: an agent-level allow would widen the project's own denies.
  const granted = new Set((agent.tools ?? []).map((t) => OPENCODE_TOOL_ACTIONS[t]).filter(Boolean));
  const derived = agent.tools
    ? [...new Set(Object.values(OPENCODE_TOOL_ACTIONS))]
        .filter((action) => !granted.has(action))
        .map((action) => ({ action, resource: "*", effect: "deny" }))
    : [];
  const permissions = agent.permissions ?? derived;
  return [
    `description: ${yamlScalar(agent.description)}`,
    `mode: ${agent.mode}`,
    ...(model ? [`model: ${yamlScalar(model)}`] : []),
    ...(permissions.length > 0
      ? [
          "permissions:",
          ...permissions.flatMap((p) => [
            `  - action: ${yamlScalar(p.action)}`,
            `    resource: ${yamlScalar(p.resource)}`,
            `    effect: ${p.effect}`,
          ]),
        ]
      : []),
  ];
};

/**
 * The generated file's text.
 *
 * @param assistant - `claude` or `opencode`.
 * @param agent - the checked agent.
 * @param body - its Markdown body.
 * @param models - the models file, when there is one.
 * @param sourceRel - the source's repository-relative path.
 * @returns the file.
 * @example
 * renderAgent("claude", agent, "# a\n", models, ".agents/agents/a.md"); // "---\nname: a\n…"
 */
export function renderAgent(
  assistant: "claude" | "opencode",
  agent: AgentSource,
  body: string,
  models: ModelMap | undefined,
  sourceRel: string,
): string {
  const lines = assistant === "claude" ? claude(agent, models) : opencode(agent, models);
  return [
    `---\n${lines.join("\n")}\n---`,
    generatedMarker(sourceRel),
    body.replace(/^\n+/, "").replace(/\s+$/, "\n"),
  ].join("\n\n");
}
