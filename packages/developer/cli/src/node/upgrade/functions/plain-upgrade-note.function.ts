/**
 * Stackra file contract:
 * Purpose: `plainUpgradeNote(mdx, origin)`, an upgrade note page as terminal text: its front matter's `title` and
 *          `description`, and its body with the file contract comment and the MDX components taken out (a
 *          `<Step title="…">` becomes a `- …:` item, its body indented under it; `<Steps>`, `<Note>` and the like
 *          drop their tags and keep their text) and every site-relative link written out against the docs origin, so
 *          a person can open it from the terminal.
 * Boundary: pure text; never evaluates the MDX. A page with no front matter keeps its whole text as the body.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */

/** A front matter field's value, unquoted. */
function field(front: string, name: string): string {
  const raw = new RegExp(`^${name}:\\s*(.*)$`, "m").exec(front)?.[1]?.trim() ?? "";
  return raw.replace(/^(["'])(.*)\1$/, "$2");
}

/**
 * The note as plain text.
 *
 * @param mdx - the page source.
 * @param origin - the docs site origin, such as `https://docs.stackra.figentra.com`.
 * @example
 * plainUpgradeNote('---\ntitle: "Upgrade to 0.37"\n---\n\n<Steps>\n  <Step title="Install">\n    Run it.\n  </Step>\n</Steps>\n', "https://d.test");
 * // { title: "Upgrade to 0.37", description: "", text: "- Install:\n  Run it." }
 */
export function plainUpgradeNote(
  mdx: string,
  origin: string,
): { readonly title: string; readonly description: string; readonly text: string } {
  const front = /^---\n([\s\S]*?)\n---\n?/.exec(mdx);
  const body = (front === null ? mdx : mdx.slice(front[0].length))
    // The file contract and any other MDX comment.
    .replaceAll(/\{\/\*[\s\S]*?\*\/\}/g, "")
    // A site-relative link, written out: [text](/path) -> text (<origin>/path).
    .replaceAll(
      /\[([^\]]+)\]\((\/[^)\s]*)\)/g,
      (_, text: string, path: string) => `${text} (${origin}${path})`,
    );
  const lines: string[] = [];
  let inStep = false;
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    const step = /^<Step\s+title="([^"]*)"\s*>(.*?)(<\/Step>)?$/.exec(trimmed);
    if (step !== null) {
      lines.push(`- ${step[1] ?? ""}:`);
      const inline = (step[2] ?? "").trim();
      if (inline !== "") lines.push(`  ${inline}`);
      inStep = step[3] === undefined;
      continue;
    }
    if (trimmed === "</Step>") {
      inStep = false;
      continue;
    }
    // Any other component tag on its own line (`<Steps>`, `</Note>`, `<Callout type="warn">`) carries no text.
    if (/^<\/?[A-Z][A-Za-z]*(\s[^>]*)?\/?>$/.test(trimmed)) continue;
    lines.push(inStep ? (trimmed === "" ? "" : `  ${trimmed}`) : line);
  }
  return {
    title: front === null ? "" : field(front[1] ?? "", "title"),
    description: front === null ? "" : field(front[1] ?? "", "description"),
    text: lines
      .join("\n")
      .replaceAll(/\n{3,}/g, "\n\n")
      .trim(),
  };
}
