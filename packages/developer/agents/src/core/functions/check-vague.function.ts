/**
 * Stackra file contract:
 * Purpose: `checkVague(text, words, tier)`, FR-29: the listed vague words in a spec's FR, NFR and AC lines (their
 *          continuation lines too, inline code aside); failures on a big spec, warnings on the others.
 * Boundary: pure; the word list comes from `.agents/quality-words.yaml`.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-29, AC-31); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";
import type { Checked } from "#core/types/checked.type";

/**
 * The vague words found in the requirement lines.
 *
 * @param text - spec.md's text.
 * @param words - the vague words.
 * @param tier - the spec's tier.
 * @returns failures for a big spec, warnings otherwise.
 * @example
 * checkVague("- **FR-1**: THE api SHALL be fast", ["fast"], "big").problems.length; // 1
 */
export function checkVague(text: string, words: readonly string[], tier: string): Checked {
  const res = words.map((w) => {
    const escaped = w
      .replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
      .replaceAll(" ", String.raw`\s+`);
    return { w, re: new RegExp(String.raw`(?<![\w-])${escaped}(?![\w-])`, "i") };
  });
  const found = new Set<string>();
  let id: string | undefined;
  for (const line of stripComments(text).split("\n")) {
    const start = /^\s*[-*] (~~)?\*\*((?:N?FR|AC)-\d+)\*\*(~~)?/.exec(line);
    if (start) id = start[1] || start[3] ? undefined : start[2];
    else if (!/^\s+\S/.test(line)) id = undefined;
    if (id === undefined) continue;
    const said = line.replaceAll(/`[^`\n]*`/g, "");
    for (const { w, re } of res)
      if (re.test(said))
        found.add(
          `spec.md: ${id} uses the vague term "${w}" (state a measurable value; .agents/quality-words.yaml has an example) (FR-29)`,
        );
  }
  return tier === "big"
    ? { problems: [...found], warnings: [] }
    : { problems: [], warnings: [...found] };
}
