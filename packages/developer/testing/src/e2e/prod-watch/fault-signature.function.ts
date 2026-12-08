/**
 * Stackra file contract:
 * Purpose: `faultSignature(fault)`, the key that makes one fault one issue (STA-3695): the rule, the spec, the page path
 *          and the detail, each cleaned of what changes between runs and variants (ids, UUIDs, long hex, numbers,
 *          query strings and the locale segment of the path), so the same fault seen in English and Arabic, on phone
 *          and desktop, in light and dark, today and tomorrow, has one signature. The project is left out on purpose.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";

/** The parts of a text that change between runs, each with what replaces it. */
const VOLATILE: readonly [RegExp, string][] = [
  [/\?[^\s"']*/g, ""],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":uuid"],
  [/\b[0-9a-f]{16,}\b/gi, ":hex"],
  [/\d+/g, ":n"],
  [/\s+/g, " "],
];

/** `text` with its volatile parts replaced. */
function clean(text: string): string {
  return VOLATILE.reduce((value, [pattern, by]) => value.replace(pattern, by), text).trim();
}

/** The locale segment a path starts with (`/ar/…`, `/en-GB/…`), which the variants differ by. */
const LOCALE_SEGMENT = /^\/[a-z]{2}(?:-[A-Za-z]{2})?(?=\/|$)/;

/**
 * The signature of `fault`.
 *
 * @param fault - the fault, with its spec when known.
 * @returns `<kind> | <spec> | <path> | <detail>`, cleaned.
 * @example
 * faultSignature({ kind: "response", path: "/ar/orders/42", detail: "500 GET https://api.tanel.app/orders/42?x=1" });
 * // "response |  | /:locale/orders/:n | :n GET https://api.tanel.app/orders/:n"
 */
export function faultSignature(fault: ProdFault): string {
  const path = clean(fault.path.replace(LOCALE_SEGMENT, "/:locale"));
  return [fault.kind, clean(fault.spec ?? ""), path, clean(fault.detail).slice(0, 300)].join(" | ");
}
