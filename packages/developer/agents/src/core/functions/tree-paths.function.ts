/**
 * Stackra file contract:
 * Purpose: `treePaths(lines)`, the repository paths a folder tree (a ```text block of `├──`/`└──`, `|--` or indented
 *          names) lists: each entry joined to its parents; a folder with listed children loses its trailing slash, so
 *          only a leaf folder entry holds everything under it.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * The paths one folder tree lists.
 *
 * @param lines - the tree block's lines.
 * @returns each entry's path, in order.
 * @example
 * treePaths(["src/", "├── a.ts"]); // ["src", "src/a.ts"]
 */
export function treePaths(lines: readonly string[]): string[] {
  const stack: { at: number; name: string; i: number }[] = [];
  const paths: string[] = [];
  for (const line of lines) {
    const m = /^((?:[├└][─-]+|[|`+]-+|[\s│|])*)(\S+)/.exec(line);
    const name = m?.[2];
    if (!m || name === undefined || /^[.…]+$/.test(name)) continue;
    const at = (m[1] ?? "").length;
    while ((stack.at(-1)?.at ?? -1) >= at) stack.pop();
    const top = stack.at(-1);
    if (top) paths[top.i] = (paths[top.i] ?? "").replace(/\/$/, "");
    const parent = stack.map((s) => (s.name.endsWith("/") ? s.name : `${s.name}/`)).join("");
    stack.push({ at, name, i: paths.length });
    paths.push(parent + name);
  }
  return paths;
}
