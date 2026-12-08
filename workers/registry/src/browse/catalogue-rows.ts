/**
 * Stackra file contract:
 * Purpose: `catalogueRows`: every catalogue row matching a query, read page by page: the items the home page's search
 *          and a namespace page list.
 * Boundary: reads the catalogue only (`RegistryStore.catalogue`), so it returns exactly what
 *           `/-/stackra/v1/catalogue` lists: no `internal` scope and no `name_rules` name.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 11 to 13); ADR 0461 (decision 3); STA-1608; STA-3774.
 */
import type { CatalogueRow } from "#src/interfaces/catalogue-row.interface";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";

/** What to read: free text, one scope and one kind, each null for "any". */
interface RowsQuery {
  readonly q: string | null;
  readonly scope: string | null;
  readonly kind: string | null;
}

/**
 * Every catalogue row matching the query, newest first.
 *
 * @example
 * await catalogueRows(deps, { q: null, scope: "@stackra", kind: "skill" });
 */
export async function catalogueRows(deps: RegistryDeps, query: RowsQuery): Promise<CatalogueRow[]> {
  const limit = deps.settings.catalogueMaxLimit;
  const rows: CatalogueRow[] = [];
  let after: { modifiedAt: string; name: string } | null = null;
  for (;;) {
    const page = await deps.store.catalogue({ ...query, after, limit });
    rows.push(...page.slice(0, limit));
    const last = page.at(limit - 1);
    if (page.length <= limit || last === undefined) return rows;
    after = { modifiedAt: last.modified_at, name: last.name };
  }
}
