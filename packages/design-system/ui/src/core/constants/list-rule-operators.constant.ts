/**
 * Stackra file contract:
 * Purpose: `LIST_RULE_OPERATORS`, the rule operators whose value is a list: `in` and `not_in` (the chosen options) and
 *          `between` (the pair of bounds).
 * Boundary: data only; the address reader and writer use it to keep a list a list on its way through the address.
 * Runtime: isomorphic
 * Governing contract: ADR 0505 (one filter model); STA-3146 (owner plan "Tanel UI: components and patterns", S5,
 *          2026-12-08).
 */
import type { RuleOperator } from "#contracts/enums/rule-operator.enum";

/** The operators that take a list of values. */
export const LIST_RULE_OPERATORS: readonly RuleOperator[] = Object.freeze([
  "in",
  "not_in",
  "between",
]);
