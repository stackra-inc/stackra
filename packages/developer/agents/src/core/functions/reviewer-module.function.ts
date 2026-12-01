/**
 * Stackra file contract:
 * Purpose: `reviewerModule(names)`, `.agents/hooks/_reviewer-agents.mjs`: the agent types (`reviewer: true`) the guard
 *          lets run a review, as a generated module.
 * Boundary: pure; deterministic.
 * Runtime: isomorphic
 * Governing contract: STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { GENERATED_BY } from "#core/constants/generated-by.constant";

/**
 * The module's text.
 *
 * @param names - the reviewer agents, sorted.
 * @returns the file.
 * @example
 * reviewerModule(["code-reviewer"]).includes('new Set(["code-reviewer"])'); // true
 */
export function reviewerModule(names: readonly string[]): string {
  const oneLine = `export const REVIEWER_AGENTS = new Set([${names.map((n) => `"${n}"`).join(", ")}]);`;
  return [
    "/**",
    " * Stackra file contract:",
    ` * Purpose: generated from .agents/agents (reviewer: true) by ${GENERATED_BY}; edit the sources, not this file.`,
    " * Boundary: data only; the agent types the guard lets run a review.",
    " * Runtime: node (agent hook)",
    " * Governing contract: ADR 0282 (decision 10); STA-2941.",
    " */",
    "/** Agent types that may run a review; the guard denies every other caller. */",
    oneLine.length <= 100
      ? oneLine
      : ["export const REVIEWER_AGENTS = new Set([", ...names.map((n) => `  "${n}",`), "]);"].join(
          "\n",
        ),
    "",
  ].join("\n");
}
