/**
 * Stackra file contract:
 * Purpose: `importsOnlyAgentsMd(text)`, whether a `CLAUDE.md` does exactly what the generated one does: import
 *          `AGENTS.md` (`@AGENTS.md`) and nothing else, once its HTML comments (a file contract, a marker) and blank
 *          lines are set aside. `stackra agents sync` and `check` accept such a file as it is, so the starter's own
 *          documented `CLAUDE.md` is not a conflict in a fresh app (STA-3462, R5).
 * Boundary: pure; text in, a boolean out. A file with any other line (a rule, a note) is someone's own and stays a
 *           conflict, so sync never overwrites a person's instructions.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9: `CLAUDE.md` imports `AGENTS.md`); STA-2941; STA-3462.
 */

/** An HTML comment, possibly over several lines. */
const COMMENT = /<!--[\s\S]*?-->/g;

// The example never quotes the contract header's marker: ADR 0007's doc check reads a block holding it as a header.
/**
 * Whether `text` only imports `AGENTS.md`.
 *
 * @param text - a `CLAUDE.md`'s text.
 * @returns true when its one line outside comments is `@AGENTS.md`.
 * @example
 * importsOnlyAgentsMd("<!-- the file's contract header -->\n\n@AGENTS.md\n"); // true
 * importsOnlyAgentsMd("@AGENTS.md\n\nAlways answer in French.\n"); // false
 */
export function importsOnlyAgentsMd(text: string): boolean {
  const lines = text
    .replaceAll(COMMENT, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  return lines.length === 1 && lines[0] === "@AGENTS.md";
}
