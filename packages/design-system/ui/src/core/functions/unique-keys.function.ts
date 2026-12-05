/**
 * Stackra file contract:
 * Purpose: `uniqueKeys(values)`, a React key for each text in a list that may repeat: the text itself, with the
 *          number of times it came before (`Refund#0`, `Refund#1`), so two equal lines never share a key.
 * Boundary: pure. Keys stay stable while the list keeps its order, and never use the array index alone.
 * Runtime: isomorphic
 * Governing contract: React's list keys; the assistant kit review (L12).
 */

/**
 * One key per value, unique even when values repeat.
 *
 * @example
 * uniqueKeys(["a", "b", "a"]); // ["a#0", "b#0", "a#1"]
 */
export function uniqueKeys(values: readonly string[]): readonly string[] {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const count = seen.get(value) ?? 0;
    seen.set(value, count + 1);
    return `${value}#${count}`;
  });
}
