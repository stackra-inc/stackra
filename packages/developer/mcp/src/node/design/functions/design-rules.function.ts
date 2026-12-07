/**
 * Stackra file contract:
 * Purpose: `designRules(input, sources)`, the `design_rules` tool: the numbered hard rules of the `stackra-ui` skill,
 *          each with its reason, read from its `SKILL.md` at run time so the rules have one source.
 * Boundary: pure over the sources; reads the rules only.
 * Runtime: node
 * Governing contract: STA-3660 (`design:rules` of the stackra-design kit).
 */
import type { DesignDocument } from "#node/design/types/design-document.type";
import type { DesignSources } from "#node/design/types/design-sources.type";

/**
 * The hard rules.
 *
 * @param _input - no arguments.
 * @param sources - the design sources.
 * @example
 * designRules({}, sources).count; // 12
 */
export function designRules(_input: object, sources: DesignSources): DesignDocument {
  const rules = sources.rules();
  return {
    ok: true,
    source: "skills/stackra-ui/SKILL.md, section Hard rules",
    count: rules.length,
    rules: rules.map(({ number, rule, reason }) => ({ number, rule, reason })),
  };
}
