/**
 * Stackra file contract:
 * Purpose: `modelMapOf(data)`, `.agents/models.yaml`'s parsed data checked as a `ModelMap`: a non-empty list of tiers,
 *          a row for every assistant of `AGENT_ASSISTANTS` whose keys are tiers and whose values are model ids or null,
 *          and every tier mapped for at least one assistant.
 * Boundary: pure; a string result lists every error.
 * Runtime: isomorphic
 * Governing contract: ADR 0282; STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { AGENT_ASSISTANTS } from "#core/constants/agent-assistants.constant";
import type { ModelMap } from "#core/types/model-map.type";

/** A plain object. */
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The map, or why it is invalid.
 *
 * @param data - the parsed YAML.
 * @returns the map, or the errors joined with "; ".
 * @example
 * modelMapOf({ tiers: ["executor"], assistants: { claude: { executor: "sonnet" }, opencode: {} } }); // ModelMap
 */
export function modelMapOf(data: unknown): ModelMap | string {
  const tiers = isRecord(data) ? data.tiers : undefined;
  const assistants = isRecord(data) && isRecord(data.assistants) ? data.assistants : {};
  const errors: string[] = [];
  const tierList = Array.isArray(tiers) ? tiers : [];
  if (tierList.length === 0 || tierList.some((t) => typeof t !== "string"))
    errors.push("'tiers' must be a non-empty list of tier names, cheapest first");
  for (const name of Object.keys(AGENT_ASSISTANTS)) {
    const row = assistants[name];
    if (!isRecord(row)) {
      errors.push(`'assistants.${name}' is missing`);
      continue;
    }
    for (const [tier, model] of Object.entries(row)) {
      if (!tierList.includes(tier))
        errors.push(`'assistants.${name}.${tier}' is not a tier in 'tiers'`);
      else if (model !== null && typeof model !== "string")
        errors.push(`'assistants.${name}.${tier}' must be a model id or null`);
    }
  }
  for (const tier of tierList)
    if (!Object.values(assistants).some((row) => isRecord(row) && String(tier) in row))
      errors.push(
        `tier '${String(tier)}' is mapped for no assistant (use null for the assistant's default)`,
      );
  if (errors.length > 0) return errors.join("; ");
  return {
    tiers: tierList as string[],
    assistants: assistants as Record<string, Record<string, string | null>>,
  };
}
