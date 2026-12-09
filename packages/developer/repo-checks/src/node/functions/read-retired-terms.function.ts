/**
 * Stackra file contract:
 * Purpose: `readRetiredTerms(text)`, the retired-terms register (`apps/docs/adr/retired-terms.yaml`) as `RetiredTerm`s,
 *          or the reasons it is unusable: a missing field, a pattern that is not a regular expression, a key used twice.
 * Boundary: pure; never throws.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945.
 */
import { parse } from "yaml";

import { RETIRED_TERMS_PATH } from "#node/constants/retired-terms-path.constant";
import type { RetiredTerm } from "#node/types/retired-term.type";

/**
 * The register's terms and what is wrong with it.
 *
 * @param text - the register file's text.
 * @example
 * readRetiredTerms('- id: a\n  label: A\n  pattern: "A b"\n  ruling: "Gone."\n').terms[0]?.label; // "A"
 */
export function readRetiredTerms(text: string): {
  readonly terms: readonly RetiredTerm[];
  readonly problems: readonly string[];
} {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    return {
      terms: [],
      problems: [`${RETIRED_TERMS_PATH}: ${(error as Error).message.split("\n")[0]}`],
    };
  }
  if (!Array.isArray(data))
    return { terms: [], problems: [`${RETIRED_TERMS_PATH}: must be a list of terms`] };
  const problems: string[] = [];
  const terms: RetiredTerm[] = [];
  const seen = new Set<string>();
  data.forEach((entry: Record<string, unknown> | null, at) => {
    const where = `${RETIRED_TERMS_PATH}: entry ${at + 1}`;
    const field = (key: string): string | undefined =>
      typeof entry?.[key] === "string" && entry[key].trim() !== "" ? entry[key] : undefined;
    const [id, label, pattern, ruling] = ["id", "label", "pattern", "ruling"].map(field);
    if (id === undefined || label === undefined || pattern === undefined || ruling === undefined) {
      problems.push(`${where} needs id, label, pattern and ruling`);
      return;
    }
    if (seen.has(id)) {
      problems.push(`${where}: id ${id} is used twice`);
      return;
    }
    seen.add(id);
    try {
      terms.push({
        id,
        label,
        pattern: new RegExp(pattern, (field("flags") ?? "").replaceAll(/[gy]/g, "")),
        ruling,
      });
    } catch {
      problems.push(`${where} (${id}): pattern is not a regular expression`);
    }
  });
  return { terms, problems };
}
