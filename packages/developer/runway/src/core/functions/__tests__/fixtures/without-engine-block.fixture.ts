/**
 * Stackra file contract:
 * Purpose: `withoutEngineBlock(text)`, a template root runway's text with its `providers.encore` block taken out,
 *          as a developer upgrading to 0.34.0 deletes it (owner, 2026-12-04: "hard remove now"). The template keeps
 *          the block until its pin moves to 0.34.0, so the fixtures beside this file (its files at 20a177a) hold it;
 *          tests read them through this helper, and read them unchanged only to prove the refusal.
 * Boundary: test helper only; text in, text out. It removes the `  encore:` block and its indented lines, and a
 *           `providers:` key (with the comment line above it) the removal leaves empty; nothing else changes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; the owner's ruling of 2026-12-04.
 */

/**
 * `text` without the engine block.
 *
 * @example
 * withoutEngineBlock("providers:\n  encore:\n    app: \"\"\nenvironments: {}\n"); // "environments: {}\n"
 */
export function withoutEngineBlock(text: string): string {
  const lines = text.split("\n");
  const start = lines.indexOf("  encore:");
  if (start === -1) return text;
  let end = start + 1;
  while (end < lines.length && (lines[end] ?? "").startsWith("    ")) end += 1;
  lines.splice(start, end - start);
  // A providers block that held only the engine block goes too, with the comment line that introduced it.
  if (lines[start - 1] === "providers:" && !(lines[start] ?? "").startsWith("  ")) {
    const from = (lines[start - 2] ?? "").startsWith("#") ? start - 2 : start - 1;
    lines.splice(from, start - from);
  }
  return lines.join("\n");
}
