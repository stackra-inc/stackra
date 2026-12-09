/**
 * Stackra file contract:
 * Purpose: `HEAD_LIB_TEMPLATE`, the `app/lib/head.ts` of a generated Fumadocs site (STA-3788): `metaOf` turns a
 *          page's head, as gen wrote it into `app/seo.json` with `@stackra/seo`'s `headTags`, into the descriptors of
 *          React Router's `meta` export: the title, each `<meta>`, each `<link>` (canonical, hreflang alternates) and
 *          each JSON-LD block, which `<Meta />` writes into the prerendered `<head>`.
 * Boundary: a constant; the emitted module is pure. A JSON-LD block is parsed back from the escaped text gen wrote and
 *           handed to React Router's `script:ld+json`, which escapes it again when it renders. `hreflang` becomes
 *           React's `hrefLang`.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 4 and 7); ADR 0514 (decision 1); STA-3788.
 */

/** The emitted `app/lib/head.ts`. */
export const HEAD_LIB_TEMPLATE = `import type { MetaDescriptor } from "react-router";

/** One element of a page's head, as @stackra/seo's headTags wrote it into app/seo.json. */
export interface HeadTag {
  readonly tag: "title" | "meta" | "link" | "script";
  readonly attributes: Readonly<Record<string, string>>;
  readonly text?: string;
}

/** The React prop name of an HTML attribute where the two differ. */
const PROPS: Readonly<Record<string, string>> = { hreflang: "hrefLang" };

/** The descriptors of React Router's meta export for a page's head; none for a path gen wrote no head for. */
export function metaOf(head: readonly HeadTag[] | undefined): MetaDescriptor[] {
  return (head ?? []).map((tag): MetaDescriptor => {
    if (tag.tag === "title") return { title: tag.text ?? "" };
    if (tag.tag === "script") return { "script:ld+json": JSON.parse(tag.text ?? "{}") as MetaDescriptor };
    const props = Object.fromEntries(
      Object.entries(tag.attributes).map(([name, value]) => [PROPS[name] ?? name, value]),
    );
    return tag.tag === "link" ? ({ tagName: "link", ...props } as MetaDescriptor) : (props as MetaDescriptor);
  });
}
`;
