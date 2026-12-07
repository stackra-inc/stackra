/**
 * Stackra file contract:
 * Purpose: `typeImportLines(fields, have)`, the `import type` lines the types of scaffolded fields need (STA-3474):
 *          `Json` from `@stackra/contracts`, an enum from the module's `enums/` folder. Package lines and the
 *          module's own (`#modules/...`) lines come apart, so a file puts a blank line between the two groups.
 * Boundary: pure. `have` holds the names each package line of the file imports already (`PublicId` from
 *           `@stackra/contracts`), which are merged into the same line, sorted, so a source is imported once.
 * Runtime: node
 * Governing contract: the import order of the house style (packages, a blank line, then `#` imports); ADR 0305.
 */
import type { FeatureField } from "#node/feature-scaffold/types/feature-field.type";

/**
 * The `import type` lines of `fields`, by group.
 *
 * @param fields - the fields of the file.
 * @param have - the names the file imports as types already, by source; merged into that source's line.
 * @example
 * typeImportLines(parseFields("data:json"), new Map([["@stackra/contracts", ["PublicId"]]])).packages;
 * // ['import type { Json, PublicId } from "@stackra/contracts";']
 */
export function typeImportLines(
  fields: readonly FeatureField[],
  have: ReadonlyMap<string, readonly string[]> = new Map(),
): { readonly packages: readonly string[]; readonly local: readonly string[] } {
  const bySource = new Map<string, Set<string>>();
  for (const [source, names] of have) bySource.set(source, new Set(names));
  for (const { typeImport } of fields)
    if (typeImport !== undefined)
      bySource.set(
        typeImport.from,
        new Set([...(bySource.get(typeImport.from) ?? []), typeImport.name]),
      );
  const lines = [...bySource]
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(
      ([source, names]) =>
        [
          source,
          `import type { ${[...names].toSorted().join(", ")} } from ${JSON.stringify(source)};`,
        ] as const,
    );
  return {
    packages: lines.filter(([source]) => !source.startsWith("#")).map(([, line]) => line),
    local: lines.filter(([source]) => source.startsWith("#")).map(([, line]) => line),
  };
}
