/**
 * Stackra file contract:
 * Purpose: `renderHeadTags`, a list of `HeadTag`s (`headTags`) as HTML for a page written as a string (a Worker's
 *          browse page, a static host's index): one element per line, attributes in the order given.
 * Boundary: a pure function. Attribute values and title text are HTML-escaped (`&`, `<`, `>`, `"` and `'`); a script's
 *           text is written as it is, because `serializeJsonLd` already turned every `<` into a JSON escape; a script
 *           text that still holds `</script` is refused rather than written. An attribute name that is not a plain
 *           HTML name is refused too, so no value can add markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 4 and 7); STA-3788.
 */
import type { HeadTag } from "#core/types/head-tag.type";

/** The HTML entity of each character an attribute value or a title may not hold raw. */
const ENTITIES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** `text` with every markup character escaped. */
const escape = (text: string): string =>
  text.replaceAll(/[&<>"']/g, (character) => ENTITIES[character] ?? character);

/** An attribute name HTML reads as one name. */
const NAME = /^[a-z][a-z0-9:_-]*$/i;

/**
 * The HTML of `tags`, one element per line.
 *
 * @example
 * `<head><meta charset="utf-8">${renderHeadTags(headTags(seo, options))}</head>`;
 * @throws TypeError when an attribute name is not a plain HTML name or a script text could close its element.
 */
export function renderHeadTags(tags: readonly HeadTag[]): string {
  return tags
    .map((tag) => {
      const attributes = Object.entries(tag.attributes)
        .map(([name, value]) => {
          if (!NAME.test(name))
            throw new TypeError(`${JSON.stringify(name)} is not an attribute name`);
          return ` ${name}="${escape(value)}"`;
        })
        .join("");
      if (tag.tag === "title") return `<title>${escape(tag.text ?? "")}</title>`;
      if (tag.tag === "script") {
        const text = tag.text ?? "";
        if (/<\/script/i.test(text)) throw new TypeError("A head script text holds </script");
        return `<script${attributes}>${text}</script>`;
      }
      return `<${tag.tag}${attributes}>`;
    })
    .join("\n");
}
