/**
 * Stackra file contract:
 * Purpose: `importBlock(external, local)`, the import lines of a generated file: the packages first, then a blank line
 *          and the member's own `#` aliases, each group in specifier order and each name list in name order (a `type`
 *          marker does not count), the order the repository's lint and formatter keep.
 * Boundary: pure; a specifier with no names is left out, and a group with none adds no blank line.
 * Runtime: node
 * Governing contract: ADR 0233 (the member's `#` aliases, never `../`); STA-3294 question 7.
 */

/** The specifiers and the names each one imports (`"type X"` for a type-only name). */
type Imports = Readonly<Record<string, readonly string[]>>;

/** The name without its `type ` marker, the key the names are ordered by. */
const bare = (name: string): string => name.replace(/^type /, "");

/** The lines of one group. */
function group(imports: Imports): string[] {
  return Object.keys(imports)
    .filter((specifier) => (imports[specifier] ?? []).length > 0)
    .toSorted()
    .map((specifier) => {
      const names = [...new Set(imports[specifier])].toSorted((a, b) =>
        bare(a) < bare(b) ? -1 : bare(a) > bare(b) ? 1 : 0,
      );
      // `import type { A, B }` when every name is a type, as the formatter and lint keep it.
      const allTypes = names.every((name) => name.startsWith("type "));
      const list = allTypes ? names.map(bare) : names;
      return `import ${allTypes ? "type " : ""}{ ${list.join(", ")} } from "${specifier}";`;
    });
}

/**
 * The import lines, ending with a blank line, or nothing when there are none.
 *
 * @param external - package imports (`@stackra/model`).
 * @param local - the member's alias imports (`#modules/notes/schemas/…`).
 * @example
 * importBlock({ "@stackra/iam": ["Permissions", "Permission"] }, {}); // 'import { Permission, Permissions } from "@stackra/iam";\n\n'
 */
export function importBlock(external: Imports, local: Imports): string {
  const groups = [group(external), group(local)].filter((lines) => lines.length > 0);
  return groups.length === 0 ? "" : `${groups.map((lines) => lines.join("\n")).join("\n\n")}\n\n`;
}
