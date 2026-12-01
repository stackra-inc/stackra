/**
 * Stackra file contract:
 * Purpose: `agentOf(raw, entry, models, hasSkill)`, one `.agents/agents/<entry>` source checked and resolved: known keys
 *          only, `name` equal to the file stem, a string description, a model string, a tier of the models file, known
 *          assistants, a valid mode, skills that exist (a `plugin:skill` name is not checked) and well-formed
 *          permissions.
 * Boundary: pure; `hasSkill` answers whether `.agents/skills/<name>/SKILL.md` exists. A string result lists every
 *           error.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { AGENT_ASSISTANTS } from "#core/constants/agent-assistants.constant";
import { AGENT_KEYS } from "#core/constants/agent-keys.constant";
import { parseFrontMatter } from "#core/functions/parse-front-matter.function";
import type { AgentSource } from "#core/types/agent-source.type";
import type { ModelMap } from "#core/types/model-map.type";

/** The errors of a permissions value. */
const permissionErrors = (permissions: unknown): string[] =>
  (Array.isArray(permissions) ? (permissions as unknown[]) : [undefined]).flatMap((p, i) => {
    const r = p as Record<string, unknown> | undefined;
    return !r ||
      typeof r.action !== "string" ||
      typeof r.resource !== "string" ||
      !["allow", "ask", "deny"].includes(String(r.effect))
      ? [
          `'permissions[${i}]' needs a string action and resource and an effect of allow, ask or deny`,
        ]
      : [];
  });

/**
 * The agent and its body, or why the source is invalid.
 *
 * @param raw - the source file's text.
 * @param entry - its file name (`code-reviewer.md`).
 * @param models - the models file, when there is one.
 * @param hasSkill - whether a skill of `.agents/skills` exists.
 * @returns the resolved agent, or the errors joined with "; ".
 * @example
 * agentOf("---\ndescription: d\n---\nbody", "a.md", undefined, () => true); // { agent: { name: "a", … }, body }
 */
export function agentOf(
  raw: string,
  entry: string,
  models: ModelMap | undefined,
  hasSkill: (name: string) => boolean,
): { readonly agent: AgentSource; readonly body: string } | string {
  const parsed = parseFrontMatter(raw);
  if (typeof parsed === "string") return parsed;
  const { data, body } = parsed;
  const stem = entry.replace(/\.md$/, "");
  const errors = Object.keys(data)
    .filter((key) => !AGENT_KEYS.has(key))
    .map((key) => `unknown key '${key}'`);
  if (data.reviewer !== undefined && typeof data.reviewer !== "boolean")
    errors.push("'reviewer' must be true or false");
  if (data.name !== undefined && data.name !== stem)
    errors.push(`'name' is '${String(data.name)}' but the file is ${entry}; they must match`);
  if (!data.description || typeof data.description !== "string")
    errors.push("missing or non-string 'description'");
  if (data.model !== undefined && typeof data.model !== "string")
    errors.push("'model' must be a string");
  if (data.tier !== undefined) {
    if (!models) errors.push("'tier' needs .agents/models.yaml, which does not exist");
    else if (!models.tiers.includes(String(data.tier)))
      errors.push(
        `'tier' is '${String(data.tier)}'; .agents/models.yaml defines: ${models.tiers.join(", ")}`,
      );
  }
  const assistants = data.assistants;
  if (
    assistants !== undefined &&
    (!Array.isArray(assistants) || assistants.some((a) => !(String(a) in AGENT_ASSISTANTS)))
  )
    errors.push(`'assistants' must be a list of: ${Object.keys(AGENT_ASSISTANTS).join(", ")}`);
  if (data.mode !== undefined && !["primary", "subagent", "all"].includes(String(data.mode)))
    errors.push("'mode' must be one of: primary, subagent, all");
  const skills = data.skills;
  if (skills !== undefined && !Array.isArray(skills))
    errors.push("'skills' must be a list of skill names");
  else
    for (const skill of (skills ?? []).map(String))
      if (!skill.includes(":") && !hasSkill(skill))
        errors.push(`skill ${skill} is not at .agents/skills/<name>/SKILL.md`);
  if (data.permissions !== undefined) errors.push(...permissionErrors(data.permissions));
  if (errors.length > 0) return errors.join("; ");
  const tools =
    data.tools === undefined
      ? undefined
      : (Array.isArray(data.tools) ? data.tools : String(data.tools).split(","))
          .map((t) => String(t).trim())
          .filter(Boolean);
  return {
    agent: {
      name: stem,
      description: String(data.description),
      ...(tools === undefined ? {} : { tools }),
      ...(data.model === undefined ? {} : { model: String(data.model) }),
      ...(data.tier === undefined ? {} : { tier: String(data.tier) }),
      mode: (data.mode ?? "subagent") as AgentSource["mode"],
      ...(data.permissions === undefined
        ? {}
        : { permissions: data.permissions as unknown as NonNullable<AgentSource["permissions"]> }),
      ...(skills === undefined ? {} : { skills: (skills as unknown[]).map(String) }),
      ...(assistants === undefined ? {} : { assistants: (assistants as unknown[]).map(String) }),
      reviewer: data.reviewer === true,
    },
    body,
  };
}
