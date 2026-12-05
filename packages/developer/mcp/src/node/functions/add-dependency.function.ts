/**
 * Stackra file contract:
 * Purpose: `addDependency(text, name, spec)`, a `package.json` text with `name` added to its `dependencies` at `spec`:
 *          one line inserted in name order into the existing multi-line block, the file's own indentation kept, so
 *          the diff is that one line (plus a comma) and the formatter has nothing to change. A file with no such
 *          block, or one written on a single line, is rewritten as two-space JSON instead.
 * Boundary: pure. Answers the text unchanged when `dependencies` declares `name` already; a `devDependencies` entry
 *           alone does not count, since the running service needs it. A file with CRLF line endings keeps them. The
 *           caller has checked that `text` parses as JSON.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (review H1: a tenant-owned model adds `@stackra/tenancy`, never a silent
 *                     global model).
 */

/** The block's opening and the indentation of its line. */
const BLOCK = /^([ \t]*)"dependencies"\s*:\s*\{/m;

/** One entry line of the block: its indentation and its name. */
const ENTRY = /^([ \t]*)"([^"]+)"\s*:/;

/**
 * Adds the dependency.
 *
 * @param text - the `package.json` text.
 * @param name - the package to add.
 * @param spec - its version spec.
 * @example
 * addDependency('{\n  "dependencies": {\n    "a": "1"\n  }\n}\n', "b", "2"); // adds `"b": "2"` after `"a": "1",`
 */
export function addDependency(text: string, name: string, spec: string): string {
  const pkg = JSON.parse(text) as Record<string, Record<string, string> | undefined>;
  if (pkg["dependencies"]?.[name] !== undefined) return text;
  // The edit works on LF lines; a CRLF file gets its CRLF endings back at the end (review R4).
  const crlf = text.includes("\r\n");
  const lf = crlf ? text.replaceAll("\r\n", "\n") : text;
  const edited = edit(lf, pkg, name, spec);
  return crlf ? edited.replaceAll("\n", "\r\n") : edited;
}

/** The LF text with the dependency added: one inserted line, or the JSON rewrite. */
function edit(
  text: string,
  pkg: Record<string, Record<string, string> | undefined>,
  name: string,
  spec: string,
): string {
  const rewrite = (): string => {
    const dependencies = { ...pkg["dependencies"], [name]: spec };
    const sorted = Object.fromEntries(
      Object.entries(dependencies).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
    return `${JSON.stringify({ ...pkg, dependencies: sorted }, null, 2)}\n`;
  };
  const block = BLOCK.exec(text);
  if (block === null) return rewrite();
  const open = block.index + block[0].length;
  const close = text.indexOf("}", open);
  const body = text.slice(open, close);
  if (!body.includes("\n")) return rewrite();
  const lines = body.split("\n");
  // The entries are the lines between the opening line's end and the closing line.
  const entries = lines
    .map((line, at) => ({ line, at, match: ENTRY.exec(line) }))
    .filter((entry) => entry.match !== null);
  const indent = entries[0]?.match?.[1] ?? `${block[1] ?? ""}  `;
  const line = `${indent}${JSON.stringify(name)}: ${JSON.stringify(spec)}`;
  const after = entries.find((entry) => (entry.match?.[2] ?? "") > name);
  if (after !== undefined) lines.splice(after.at, 0, `${line},`);
  else {
    const last = entries.at(-1);
    if (last === undefined) lines.splice(1, 0, line);
    else {
      lines[last.at] = `${last.line.replace(/,?\s*$/, "")},`;
      lines.splice(last.at + 1, 0, line);
    }
  }
  const result = text.slice(0, open) + lines.join("\n") + text.slice(close);
  // Fall back to the rewrite when the block held anything this edit did not expect.
  try {
    return (JSON.parse(result) as typeof pkg)["dependencies"]?.[name] === spec ? result : rewrite();
  } catch {
    return rewrite();
  }
}
