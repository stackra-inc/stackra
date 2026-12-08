/**
 * Stackra file contract:
 * Purpose: `pickKindEntries(entries, value)`, the entries of a kind with its own entry set (a product UI package) that
 *          a `--entries` value names, in the set's order; every entry when the value is absent.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0436 (decision 2).
 */
import type { ScaffoldEntry } from "#node/scaffold/types/scaffold-entry.type";

/**
 * The picked entries.
 *
 * @param entries - the kind's entry set (`UI_PACKAGE_ENTRIES`).
 * @param value - `--entries`: undefined (every entry), an array or a comma list.
 * @throws Error when a name is not in the set, or when the value picks none (`none` or empty): a UI package with no
 *         entry has nothing for any line to load.
 * @example
 * pickKindEntries(UI_PACKAGE_ENTRIES, "native,console"); // ["console", "native"]
 */
export function pickKindEntries(
  entries: Readonly<Record<string, ScaffoldEntry>>,
  value: string | readonly string[] | undefined,
): string[] {
  const names = Object.keys(entries);
  if (value === undefined) return names;
  const list = (Array.isArray(value) ? value : String(value).split(","))
    .map((e: string) => e.trim())
    .filter((e: string) => e !== "" && e !== "none");
  for (const e of list)
    if (!names.includes(e)) throw new Error(`unknown entry "${e}" — one of: ${names.join(", ")}`);
  if (list.length === 0)
    throw new Error(`--entries must name at least one entry — one of: ${names.join(", ")}`);
  return names.filter((e) => list.includes(e));
}
