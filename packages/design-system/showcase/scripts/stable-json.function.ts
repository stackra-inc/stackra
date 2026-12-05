/**
 * Stackra file contract:
 * Purpose: `stableJson`, JSON with sorted object keys and 2-space indent (gen.ts then runs it through oxfmt), or
 *          compact for the shipped catalogue.
 * Boundary: a pure function.
 * Runtime: node
 * Governing contract: showcase redesign spec (2026-10-27) section 7.2; STA-3297 (the compact catalogue).
 */

function sortKeys(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sortKeys);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.keys(node)
      .toSorted()
      .map((key) => [key, sortKeys((node as Record<string, unknown>)[key])]),
  );
}

/**
 * `value` as stable JSON text with a trailing newline.
 *
 * @param value - any JSON value; object keys are sorted at every depth.
 * @param indent - spaces per level; 0 writes compact JSON, as the catalogue @stackra/ui ships (STA-3297, review L8).
 * @returns the text.
 */
export function stableJson(value: unknown, indent = 2): string {
  return `${JSON.stringify(sortKeys(value), null, indent === 0 ? undefined : indent)}\n`;
}
