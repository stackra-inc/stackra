/**
 * Stackra file contract:
 * Purpose: `openingTags(text)`, every JSX opening tag in comment-free source: its name, where it starts and ends,
 *          whether it closes itself, and its attributes (values as written, not looked into). A `<` glued to a name,
 *          a call or an index opens type arguments or compares (`Promise<Approval>`, `a<B`) and is skipped, unless
 *          the name is a real HTML or SVG tag (`one<br />two`).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import { JSX_RAW_TAGS } from "#node/design/constants/jsx-raw-tags.constant";
import { afterBraces } from "#node/design/functions/after-braces.function";
import { afterString } from "#node/design/functions/after-string.function";
import type { JsxAttribute } from "#node/design/types/jsx-attribute.type";
import type { JsxOpeningTag } from "#node/design/types/jsx-opening-tag.type";

/**
 * The attributes of the opening tag whose name ends at `from`, where the tag ends and whether it closes itself, or
 * nothing when the text is not an element.
 */
function readAttributes(
  text: string,
  from: number,
): { attributes: JsxAttribute[]; end: number; isSelfClosing: boolean } | undefined {
  const attributes: JsxAttribute[] = [];
  let i = from;
  const skipSpace = () => {
    while (/\s/.test(text[i] ?? "")) i += 1;
  };
  for (;;) {
    skipSpace();
    if (text[i] === ">") return { attributes, end: i + 1, isSelfClosing: false };
    if (text[i] === "/" && text[i + 1] === ">")
      return { attributes, end: i + 2, isSelfClosing: true };
    if (text[i] === "{") {
      i = afterBraces(text, i); // {...spread}
      continue;
    }
    const name = /^[A-Za-z_$][\w$:-]*/.exec(text.slice(i, i + 80))?.[0];
    if (name === undefined) return undefined;
    const at = i;
    i += name.length;
    skipSpace();
    if (text[i] !== "=") {
      attributes.push({ name, at, value: "", valueAt: at });
      continue;
    }
    i += 1;
    skipSpace();
    const start = i;
    if (text[i] === '"' || text[i] === "'") i = afterString(text, i);
    else if (text[i] === "{") i = afterBraces(text, i);
    else return undefined;
    attributes.push({ name, at, value: text.slice(start, i), valueAt: start });
  }
}

/**
 * The JSX opening tags.
 *
 * @param text - source with comments blanked.
 * @example
 * openingTags('<Button variant="core" />')[0]?.attributes[0]?.name; // "variant"
 */
export function openingTags(text: string): JsxOpeningTag[] {
  const tags: JsxOpeningTag[] = [];
  for (const match of text.matchAll(/<([A-Za-z][\w.]*)(?:<[^<>()]*>)?(?=[\s/>])/g)) {
    const name = match[1] ?? "";
    const isGlued = /[\w$.)\]]/.test(text[match.index - 1] ?? "");
    if (isGlued && (!JSX_RAW_TAGS.has(name) || name === "object" || name === "symbol")) continue;
    const read = readAttributes(text, match.index + match[0].length);
    if (read !== undefined) tags.push({ name, at: match.index, ...read });
  }
  return tags;
}
