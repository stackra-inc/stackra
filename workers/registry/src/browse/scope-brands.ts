/**
 * Stackra file contract:
 * Purpose: `scopeBrandsOf`: every public namespace of the registry as a `ScopeBrand`, in home-page order (the
 *          configured `order`, then the scope), with its item counts per kind.
 * Boundary: two D1 reads per page (the public scopes and their counts); no rule is decided here. Only `open` and
 *           `licensed` scopes are read, so an `internal` scope never reaches a page. The scope list is data
 *           (`scopes` rows, migration 0019), never a list in code.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 to 12); ADR 0527 (namespaces as data); STA-3774.
 */
import { scopeBrandOf } from "#src/browse/scope-brand-of";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * Every public namespace, in home-page order.
 *
 * @example
 * (await scopeBrandsOf(deps)).map((brand) => brand.scope); // ["@stackra", "@stackra-pro", "@tanel", "@figentra-oss"]
 */
export async function scopeBrandsOf(deps: RegistryDeps): Promise<ScopeBrand[]> {
  const [rows, counts] = await Promise.all([
    deps.store.publicScopes(),
    deps.store.scopeKindCounts(),
  ]);
  const byScope = new Map<string, Record<string, number>>();
  for (const { scope, kind, count } of counts)
    byScope.set(scope, { ...byScope.get(scope), [kind]: Number(count) });
  const brands: ScopeBrand[] = [];
  for (const row of rows)
    // publicScopes reads only these two rules; the check keeps the type honest if a row ever says otherwise.
    if (row.read_rule === "open" || row.read_rule === "licensed")
      brands.push(scopeBrandOf({ ...row, read_rule: row.read_rule }, byScope.get(row.scope) ?? {}));
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here; toSorted is ES2023 and the base lib is ES2022
  return brands.sort((a, b) => a.order - b.order || a.scope.localeCompare(b.scope));
}
