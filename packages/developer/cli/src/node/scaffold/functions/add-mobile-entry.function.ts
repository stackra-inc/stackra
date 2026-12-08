/**
 * Stackra file contract:
 * Purpose: `addMobileEntry(text, name, title)`, the root runway's text with a mobile entry for a new `app:mobile`
 *          member (`stackra new app:mobile <name>` in a product, STA-3665): `mobile.<name>` built from the member
 *          (`member: apps/<name>`), named `title` in English, on the `production` EAS channel. That entry is what
 *          `stackra build --product` and Runway's store workflow build and submit; the developer adds the app's own
 *          ids, EAS project and store accounts to it.
 * Boundary: pure: YAML text in, the new text out with every other key and comment kept, or `added: false` and the text
 *           unchanged when `mobile.<name>` already exists, the text is not a YAML map, or `mobile` holds something
 *           other than a map. An empty `mobile:` (a placeholder, often with a comment) becomes the map. Writes nothing.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 2: an app is a runway entry); ADR 0441 (decision 3); ADR 0515.
 */
import { isMap, isScalar, parseDocument } from "yaml";

/**
 * The root runway with `mobile.<name>` for the member `apps/<name>`.
 *
 * @param text - the root `runway.yaml`.
 * @param name - the member's name (`field`), also the app key.
 * @param title - the app's English name (`Field`).
 * @example
 * addMobileEntry("version: 3\n", "field", "Field").text;
 * // "version: 3\nmobile:\n  field:\n    member: apps/field\n    identity:\n      name:\n        en: Field\n    eas:\n …"
 */
export function addMobileEntry(
  text: string,
  name: string,
  title: string,
): { readonly text: string; readonly added: boolean } {
  const document = parseDocument(text);
  if (document.errors.length > 0 || !isMap(document.contents) || document.hasIn(["mobile", name]))
    return { text, added: false };
  // `mobile:` with no value parses as a null scalar, and `setIn` cannot walk into it: the entry replaces it with a
  // map, keeping the key's comment. Any other non-map value is the developer's to fix, so the text stays as it is.
  const mobile = document.get("mobile", true);
  if (mobile !== undefined && !isMap(mobile)) {
    if (!isScalar(mobile) || mobile.value !== null) return { text, added: false };
    const map = document.createNode({});
    if (mobile.comment !== undefined) map.comment = mobile.comment;
    if (mobile.commentBefore !== undefined) map.commentBefore = mobile.commentBefore;
    document.set("mobile", map);
  }
  document.setIn(
    ["mobile", name],
    document.createNode({
      member: `apps/${name}`,
      identity: { name: { en: title } },
      eas: { channel: "production" },
    }),
  );
  return { text: document.toString(), added: true };
}
