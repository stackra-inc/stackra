/**
 * Stackra file contract:
 * Purpose: `parseFrontMatter(raw)`, the front matter and body of an agent or rule source: the small YAML subset these
 *          files use (scalars, booleans, flow lists `[a, b]` over one or more lines, block lists and a `permissions`
 *          list of maps). Comment lines are skipped.
 * Boundary: pure; a string result names why the file cannot be read.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** A front matter value. */
type Value = string | boolean | string[] | Record<string, unknown>[];

/** `s` without one pair of matching outer quotes. */
const unquote = (s: string): string =>
  (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))
    ? s.slice(1, -1)
    : s;

/** A boolean, a flow list or a scalar. */
const scalarOrList = (v: string): string | boolean | string[] => {
  if (v === "true") return true;
  if (v === "false") return false;
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    return inner === ""
      ? []
      : inner
          .split(",")
          .map((s) => unquote(s.trim()))
          .filter((s) => s !== "");
  }
  return unquote(v);
};

/** A `key: value` line. */
const KEY = /^([A-Za-z_][\w-]*):\s*(.*)$/;

/** Reads the `permissions:` list of maps starting after line `i`; returns it and the last line read. */
const permissionsAt = (
  lines: readonly string[],
  start: number,
): [Record<string, unknown>[], number] => {
  let i = start;
  const permissions: Record<string, unknown>[] = [];
  while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1] ?? "")) {
    i += 1;
    const permission: Record<string, unknown> = {};
    let match = KEY.exec((lines[i] ?? "").trim().replace(/^-\s+/, ""));
    if (match) permission[match[1] ?? ""] = scalarOrList((match[2] ?? "").trim());
    while (i + 1 < lines.length && /^\s+[A-Za-z_][\w-]*:\s*/.test(lines[i + 1] ?? "")) {
      i += 1;
      match = KEY.exec((lines[i] ?? "").trim());
      if (match) permission[match[1] ?? ""] = scalarOrList((match[2] ?? "").trim());
    }
    permissions.push(permission);
  }
  return [permissions, i];
};

/**
 * The parsed file.
 *
 * @param raw - the file's text.
 * @returns the data and the body, or why it cannot be read.
 * @example
 * parseFrontMatter("---\nname: a\ntools: [Read, Grep]\n---\n# a\n"); // { data: { name: "a", tools: [...] }, body: "# a\n" }
 */
export function parseFrontMatter(
  raw: string,
): { readonly data: Record<string, Value>; readonly body: string } | string {
  if (!raw.startsWith("---\n") && !raw.startsWith("---\r\n")) return 'it must start with "---"';
  const open = raw.indexOf("\n");
  const close = raw.indexOf("\n---", open);
  if (close === -1) return 'its front matter has no closing "---"';
  const lines = raw.slice(open + 1, close).split(/\r?\n/);
  const data: Record<string, Value> = {};
  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? "").trim();
    if (!line || line.startsWith("#")) continue;
    const m = KEY.exec(line);
    if (!m) continue;
    const key = m[1] ?? "";
    let value = (m[2] ?? "").trim();
    if (key === "permissions" && value === "") {
      const [permissions, last] = permissionsAt(lines, i);
      data.permissions = permissions;
      i = last;
      continue;
    }
    if (value.startsWith("[") && !value.endsWith("]")) {
      const parts = [value];
      while (i + 1 < lines.length && !parts.at(-1)?.trimEnd().endsWith("]")) {
        i += 1;
        parts.push((lines[i] ?? "").trim());
      }
      value = parts.join(" ");
    } else if (value === "" && /^\s*-\s+/.test(lines[i + 1] ?? "")) {
      const items: string[] = [];
      while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1] ?? "")) {
        i += 1;
        items.push(unquote((lines[i] ?? "").trim().replace(/^-\s+/, "")));
      }
      data[key] = items;
      continue;
    }
    data[key] = scalarOrList(value);
  }
  return { data, body: raw.slice(close + 4).replace(/^\r?\n/, "") };
}
