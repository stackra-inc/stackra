/**
 * Stackra file contract:
 * Purpose: `collectionFilterOf()`, a rule tree checked and copied in one fixed shape: a group's `match`, `conditions`,
 *          `id` and `groups`, a condition's `id`, `field`, `operator` and `value`, in that order, so the same filter
 *          always writes the same text.
 * Boundary: pure. It reads anything (a filter from the engine, or JSON from an address a person may have edited) and
 *           answers undefined for anything that is not a rule tree: an unknown operator, a value that is neither text
 *           nor a list of texts, or groups nested deeper than eight.
 * Runtime: isomorphic
 * Governing contract: ADR 0505 (one filter model); STA-3146 (owner plan "Tanel UI: components and patterns", S5,
 *          2026-12-08: a filtered list shareable as a link).
 */
import { RuleOperator } from "#contracts/enums/rule-operator.enum";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { RuleCondition } from "#contracts/types/rule-condition.type";

/** How deep groups may nest: deeper trees are refused rather than walked. */
const MAX_DEPTH = 8;

/** A plain object's fields, or null for anything else. */
const fieldsOf = (value: unknown): Readonly<Record<string, unknown>> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : null;

/** One condition in the fixed shape, or undefined. */
function conditionOf(value: unknown): RuleCondition | undefined {
  const fields = fieldsOf(value);
  if (fields === null) return undefined;
  const { id, field, operator, value: given } = fields;
  if (typeof id !== "string" || typeof field !== "string" || typeof operator !== "string")
    return undefined;
  const known = RuleOperator.find((candidate) => candidate === operator);
  if (known === undefined) return undefined;
  if (typeof given === "string") return { id, field, operator: known, value: given };
  if (Array.isArray(given) && given.every((entry) => typeof entry === "string"))
    return { id, field, operator: known, value: [...(given as readonly string[])] };
  return undefined;
}

/** One group in the fixed shape, or undefined. */
function groupOf(value: unknown, depth: number): CollectionFilter | undefined {
  const fields = fieldsOf(value);
  if (fields === null || depth > MAX_DEPTH) return undefined;
  const { match, conditions, id, groups } = fields;
  if ((match !== "all" && match !== "any") || !Array.isArray(conditions)) return undefined;
  const checked: RuleCondition[] = [];
  for (const entry of conditions) {
    const condition = conditionOf(entry);
    if (condition === undefined) return undefined;
    checked.push(condition);
  }
  if (id !== undefined && typeof id !== "string") return undefined;
  let given: readonly unknown[] | undefined;
  if (groups !== undefined) {
    if (!Array.isArray(groups)) return undefined;
    given = groups;
  }
  const nested: CollectionFilter[] = [];
  for (const entry of given ?? []) {
    const group = groupOf(entry, depth + 1);
    if (group === undefined) return undefined;
    nested.push(group);
  }
  return {
    match,
    conditions: checked,
    ...(typeof id === "string" ? { id } : {}),
    ...(given === undefined ? {} : { groups: nested }),
  };
}

/**
 * The rule tree in its fixed shape.
 *
 * @param value - a filter, or anything read from outside
 * @returns the checked copy, or undefined when `value` is not a rule tree
 * @example
 * collectionFilterOf(JSON.parse('{"match":"any","conditions":[]}')); // { match: "any", conditions: [] }
 * collectionFilterOf({ match: "all", conditions: [{ id: "x" }] }); // undefined
 */
export function collectionFilterOf(value: unknown): CollectionFilter | undefined {
  return groupOf(value, 0);
}
