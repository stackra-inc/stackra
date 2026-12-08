/**
 * Stackra file contract:
 * Purpose: `collectionAddressWith()`, a query string with a list's part replaced: `q`, the quick filters as
 *          `f.<column>` (or any other rule tree as `filter`, JSON in a fixed shape), `sort` and `page`, in that order
 *          after the app's own keys, which are kept as they were.
 * Boundary: pure. It writes exactly what `collectionAddressOf` reads back, so the same state always makes the same
 *           text: a filter goes as `f.<column>` only when every condition is a quick filter of an all-match group
 *           (the shape `FilterBar` writes), otherwise whole as `filter`. A rule tree too deep to check is left out.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the address format
 *          `?q=…&f.<id>=…&sort=name.asc&page=2`); ADR 0505 (one filter model).
 */
import { RuleOperator } from "#contracts/enums/rule-operator.enum";
import type { CollectionAddressState } from "#contracts/types/collection-address-state.type";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { RuleCondition } from "#contracts/types/rule-condition.type";
import { LIST_RULE_OPERATORS } from "#core/constants/list-rule-operators.constant";
import { collectionFilterOf } from "#core/functions/collection-filter-of.function";
import { quickFilterIdOf } from "#core/functions/quick-filter-id-of.function";

/** True for a key of a list's part of the address. */
const isListKey = (key: string): boolean =>
  key === "q" || key === "sort" || key === "page" || key === "filter" || key.startsWith("f.");

/** True for a quick filter the `f.<column>` form carries exactly: a list operator with a list, any other with text. */
const isQuick = (condition: RuleCondition): boolean =>
  condition.field !== "" &&
  condition.id === quickFilterIdOf(condition.field) &&
  (LIST_RULE_OPERATORS.includes(condition.operator)
    ? typeof condition.value !== "string" && condition.value.length > 0
    : typeof condition.value === "string");

/** True when the whole filter is quick filters of one all-match group. */
const isQuickOnly = (filter: CollectionFilter): boolean =>
  filter.match === "all" &&
  filter.id === undefined &&
  (filter.groups ?? []).length === 0 &&
  filter.conditions.every(isQuick);

/** The key of a quick filter: the operator named after the column unless it is `equals` and the name is not taken. */
function quickKeyOf(condition: RuleCondition): string {
  const endsLikeOperator = RuleOperator.some((operator) =>
    condition.field.endsWith(`.${operator}`),
  );
  return condition.operator === "equals" && !endsLikeOperator
    ? `f.${condition.field}`
    : `f.${condition.field}.${condition.operator}`;
}

/** Writes the filter into `params`: quick filters as `f.<column>`, any other tree whole as `filter`. */
function writeFilter(params: URLSearchParams, filter: CollectionFilter): void {
  if (isQuickOnly(filter)) {
    for (const condition of filter.conditions) {
      const key = quickKeyOf(condition);
      if (typeof condition.value === "string") params.append(key, condition.value);
      else for (const value of condition.value) params.append(key, value);
    }
    return;
  }
  const tree = collectionFilterOf(filter);
  if (tree !== undefined) params.set("filter", JSON.stringify(tree));
}

/**
 * The query string with a list's part replaced by `address`.
 *
 * @param query - the address's query string now, with or without its leading `?`
 * @param address - the list's part; a part left out is removed from the address
 * @returns the query string, without `?`
 * @example
 * collectionAddressWith("tab=2&q=old", { search: "ada", page: 1 }); // "tab=2&q=ada&page=2"
 */
export function collectionAddressWith(query: string, address: CollectionAddressState): string {
  const params = new URLSearchParams(query);
  // The list's keys are gathered first: deleting while walking the live list would skip some.
  const listKeys = [...params.keys()].filter(isListKey);
  for (const key of listKeys) params.delete(key);
  if (address.search !== undefined && address.search !== "") params.set("q", address.search);
  if (address.filter !== undefined) writeFilter(params, address.filter);
  if (address.sort !== undefined) {
    if (address.sort.length === 0) params.set("sort", "");
    for (const key of address.sort)
      params.append("sort", `${key.column}.${key.direction === "ascending" ? "asc" : "desc"}`);
  }
  if (address.page !== undefined && address.page > 0) params.set("page", String(address.page + 1));
  return params.toString();
}
