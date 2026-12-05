/**
 * Stackra file contract:
 * Purpose: `refText(value)`, the text an answer block draws for a catalogue value (`ANSWER_REF_SCHEMA`): a number or a
 *          string as it is, and an unresolved `{ ref }` as an em dash.
 * Boundary: pure. The server resolves every `{ ref: { call, path } }` before it sends a part (ADR 0538 decision 22);
 *           one that reaches the client is drawn as an em dash, never as the reference itself, so no tool path leaks
 *           into the page.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22).
 */

/** What an unresolved reference draws. */
const UNRESOLVED = "—";

/**
 * The text of a catalogue value.
 *
 * @example
 * refText(42); // "42"
 * refText({ ref: { call: "c1", path: "total" } }); // "—"
 */
export function refText(value: unknown): string {
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value;
  return UNRESOLVED;
}
