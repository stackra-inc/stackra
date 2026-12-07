/**
 * Stackra file contract:
 * Purpose: `parseIconNames(source)`, the icon names a `ui-icons.constant.ts` of `@stackra/ui` registers: the keys of
 *          the object passed to `defineIconRegistry`, in file order.
 * Boundary: pure; reads text, runs nothing. Throws when the file holds no such call, which the caller reports as an
 *           invalid source.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * The registered icon names.
 *
 * @param source - the text of a `ui-icons.constant.ts`.
 * @throws Error when there is no `defineIconRegistry({` call, or it is not closed.
 * @example
 * parseIconNames('export const UI_ICONS = defineIconRegistry({\n  check: Check,\n  "circle-check": CircleCheck,\n})');
 * // ["check", "circle-check"]
 */
export function parseIconNames(source: string): string[] {
  const call = source.indexOf("defineIconRegistry({");
  if (call === -1) throw new Error("no defineIconRegistry({ call found");
  const open = source.indexOf("{", call);
  const close = source.indexOf("\n})", open);
  if (close === -1) throw new Error("the defineIconRegistry call is not closed");
  const body = source.slice(open + 1, close);
  return [...body.matchAll(/^\s*(?:"([^"]+)"|([A-Za-z_$][\w$]*))\s*:/gm)].map(
    (match) => match[1] ?? match[2] ?? "",
  );
}
