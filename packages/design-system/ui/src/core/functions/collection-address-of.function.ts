/**
 * Stackra file contract:
 * Purpose: `collectionAddressOf()`, a list's part of an address read from its query string: `q` (the search),
 *          `f.<column>` (a quick filter: `f.status=paid` is "status equals paid", `f.team.in=a&f.team.in=b` is "team is
 *          a or b", any operator as the last dot part), `filter` (any other rule tree, as JSON), `sort` (one
 *          `<column>.asc` or `<column>.desc` per key, most significant first; `sort=` for no sort) and `page` (from 2).
 * Boundary: pure. The address is input from outside, so anything malformed is dropped rather than trusted: a sort key
 *           without a direction (a sort with no good key says nothing), a page that is not a whole number above 1, a
 *           `filter` that is not a rule tree, a second quick filter on the same column. Every other key of the query is
 *           the app's and is ignored here. Which columns exist is the list's to check.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the address format
 *          `?q=…&f.<id>=…&sort=name.asc&page=2`); ADR 0505 (one filter model).
 */
import { RuleOperator } from "#contracts/enums/rule-operator.enum";
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { RuleCondition } from "#contracts/types/rule-condition.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";
import { LIST_RULE_OPERATORS } from "#core/constants/list-rule-operators.constant";
import { collectionFilterOf } from "#core/functions/collection-filter-of.function";
import { quickFilterIdOf } from "#core/functions/quick-filter-id-of.function";

/** The prefix of a quick filter's key. */
const QUICK = "f.";

/** The sort keys of the `sort` values: each `<column>.<asc|desc>`, a column once, malformed ones dropped. */
function sortOf(values: readonly string[]): readonly SortDescriptor[] {
  const keys: SortDescriptor[] = [];
  for (const value of values) {
    const at = value.lastIndexOf(".");
    const column = value.slice(0, at);
    const direction = value.slice(at + 1);
    if (at <= 0 || (direction !== "asc" && direction !== "desc")) continue;
    if (keys.some((key) => key.column === column)) continue;
    keys.push({ column, direction: direction === "asc" ? "ascending" : "descending" });
  }
  return keys;
}

/** The quick filters of the `f.<column>[.<operator>]` keys, in the order they first appear; one per column. */
function quickFiltersOf(params: URLSearchParams): CollectionFilter | undefined {
  const conditions: RuleCondition[] = [];
  const fields = new Set<string>();
  for (const key of new Set(params.keys())) {
    if (!key.startsWith(QUICK)) continue;
    const rest = key.slice(QUICK.length);
    const at = rest.lastIndexOf(".");
    const suffix = at > 0 ? rest.slice(at + 1) : "";
    const named = RuleOperator.find((operator) => operator === suffix);
    const field = named === undefined ? rest : rest.slice(0, at);
    if (field === "" || fields.has(field)) continue;
    fields.add(field);
    const operator = named ?? "equals";
    const values = params.getAll(key);
    conditions.push({
      id: quickFilterIdOf(field),
      field,
      operator,
      value: LIST_RULE_OPERATORS.includes(operator) ? values : (values[0] ?? ""),
    });
  }
  return conditions.length === 0 ? undefined : { match: "all", conditions };
}

/** The filter of the address: the `filter` rule tree when there is one, the quick filters otherwise. */
function filterOf(params: URLSearchParams): CollectionFilter | undefined {
  const tree = params.get("filter");
  if (tree === null) return quickFiltersOf(params);
  try {
    return collectionFilterOf(JSON.parse(tree));
  } catch {
    return undefined;
  }
}

/**
 * A list's part of an address.
 *
 * @param query - the query string, with or without its leading `?`
 * @returns the parts the address holds; a part it does not hold is left out
 * @example
 * collectionAddressOf("?q=ada&f.status=paid&sort=total.desc&page=2");
 * // { search: "ada", filter: { match: "all", conditions: [{ id: "filter:status", field: "status",
 * //   operator: "equals", value: "paid" }] }, sort: [{ column: "total", direction: "descending" }], page: 1 }
 */
export function collectionAddressOf(query: string): CollectionAddressState {
  const params = new URLSearchParams(query);
  const filter = filterOf(params);
  const sortValues = params.getAll("sort");
  const sort = sortOf(sortValues);
  // `sort=` says "no sort"; a sort whose every key is malformed says nothing.
  const isSortSaid =
    sortValues.length > 0 && (sort.length > 0 || sortValues.every((v) => v === ""));
  const pageText = params.get("page");
  const pageNumber = pageText !== null && /^\d+$/.test(pageText) ? Number(pageText) : 0;
  return {
    ...(params.has("q") ? { search: params.get("q") ?? "" } : {}),
    ...(filter === undefined ? {} : { filter }),
    ...(isSortSaid ? { sort } : {}),
    ...(Number.isSafeInteger(pageNumber) && pageNumber > 1 ? { page: pageNumber - 1 } : {}),
  };
}
