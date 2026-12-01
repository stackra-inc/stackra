/**
 * Stackra file contract:
 * Purpose: `contractDrift(plan, read)`, FR-30: each function a design declares in its interface blocks (a plan's
 *          `## Components` parts, a small spec's `## Design`) exists in a file of its component's folder trees with the
 *          same signature; a missing or changed one, and an interface block nothing can be read from, is reported.
 * Boundary: pure; reads files only through `read`.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30, AC-33, P-034); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { NOT_CODE_LANGUAGES } from "#core/constants/not-code-languages.constant";
import { TREE_LANGUAGES } from "#core/constants/tree-languages.constant";
import { declarations } from "#core/functions/declarations.function";
import { stripComments } from "#core/functions/strip-comments.function";
import { treePaths } from "#core/functions/tree-paths.function";

/** The fenced blocks of `text`, each with its language. */
const blocks = (text: string): { lang: string; body: string }[] =>
  [...text.matchAll(/^[ \t]*(`{3,}|~{3,})[ \t]*([^\s`]*)[^\n]*\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm)].map(
    (m) => ({ lang: (m[2] ?? "").toLowerCase(), body: m[3] ?? "" }),
  );

/** The design parts: each `###` under `## Components` or `## Design`, or the section itself when it has none. */
const parts = (doc: string): { name: string; part: string }[] => {
  const found: { name: string; part: string }[] = [];
  for (const [, title = "", body = ""] of stripComments(doc).matchAll(
    /^## (Components|Design)\b[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/gm,
  )) {
    const subs = [...body.matchAll(/^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)];
    if (subs.length > 0)
      for (const [, name = "", part = ""] of subs) found.push({ name: name.trim(), part });
    else found.push({ name: title, part: body });
  }
  return found;
};

/** Whether the block's text has anything but comments. */
const hasCode = (body: string): boolean =>
  body
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/^[ \t]*(?:\/\/|#).*$/gm, "")
    .trim() !== "";

/**
 * The declared interfaces the code lacks or changed.
 *
 * @param plan - a plan, or a small spec with its `## Design`.
 * @param read - a repository-relative file's text, or undefined for a folder or a missing file.
 * @returns the declared interfaces missing or declared otherwise.
 * @example
 * contractDrift(plan, (p) => readFileSync(p, "utf8")); // []
 */
export function contractDrift(plan: string, read: (path: string) => string | undefined): string[] {
  const problems: string[] = [];
  for (const { name, part } of parts(plan)) {
    const all = blocks(part);
    const files = all
      .filter((b) => TREE_LANGUAGES.has(b.lang))
      .flatMap((b) => treePaths(b.body.split("\n")))
      .filter((p) => !/[*{}]/.test(p) && !p.endsWith("/"))
      .flatMap((p) => {
        const text = read(p);
        return text === undefined ? [] : [{ path: p, found: declarations(text) }];
      });
    for (const [i, b] of all.entries()) {
      if (NOT_CODE_LANGUAGES.has(b.lang)) continue;
      const declared = declarations(b.body);
      if (declared.size === 0) {
        if (hasCode(b.body))
          problems.push(
            `component \`${name}\`: interface block ${i + 1} (\`\`\`${b.lang}) declares no function that can be read (FR-30)`,
          );
        continue;
      }
      for (const [fn, sig] of declared) {
        const at = files.filter((f) => f.found.has(fn));
        const first = at[0];
        if (first === undefined)
          problems.push(
            `component \`${name}\` declares \`${fn}\`, which no file of its folder tree has (FR-30)`,
          );
        else if (!at.some((f) => f.found.get(fn) === sig))
          problems.push(
            `component \`${name}\` declares \`${sig}\`, but \`${first.path}\` has \`${first.found.get(fn) ?? ""}\` (FR-30)`,
          );
      }
    }
  }
  return problems;
}
