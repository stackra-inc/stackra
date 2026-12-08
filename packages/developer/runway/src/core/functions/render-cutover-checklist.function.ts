/**
 * Stackra file contract:
 * Purpose: `renderCutoverChecklist(items, oldHost, newHost)`, the after-cutover checklist as Markdown: a heading, then
 *          three task lists (before the flip, the URLs to change, after the flip), each change with its old and new
 *          URL and where to change it. The same text goes to the terminal and to the run summary (STA-3688).
 * Boundary: pure; URLs and names only.
 * Runtime: isomorphic
 * Governing contract: STA-3688.
 */
import type { CutoverChecklistItem } from "#core/types/cutover-checklist-item.type";

/** The heading of each phase. */
const PHASES = [
  ["before", "Before the flip"],
  ["change", "Change every URL"],
  ["after", "After the flip"],
] as const;

/**
 * The checklist as Markdown.
 *
 * @example
 * renderCutoverChecklist(items, "app.old.example", "app.example.com");
 * // "## After cutover: app.old.example to app.example.com\n\n### Before the flip\n\n- [ ] deploy the prep: …"
 */
export function renderCutoverChecklist(
  items: readonly CutoverChecklistItem[],
  oldHost: string,
  newHost: string,
): string {
  const lines = [`## After cutover: ${oldHost} to ${newHost}`, ""];
  for (const [phase, title] of PHASES) {
    const own = items.filter((item) => item.phase === phase);
    if (own.length === 0) continue;
    lines.push(`### ${title}`, "");
    for (const item of own)
      lines.push(
        item.oldUrl === undefined
          ? `- [ ] ${item.subject}: ${item.where}`
          : `- [ ] ${item.subject}: \`${item.oldUrl}\` to \`${item.newUrl ?? ""}\` (${item.where})`,
      );
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
