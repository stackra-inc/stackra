/**
 * Stackra file contract:
 * Purpose: `HeadTag`, one element of a page's `<head>` as `headTags` describes it: its tag name (`title`, `meta`,
 *          `link` or `script`), its attributes and, for `title` and `script`, its text. A React Router `meta()` export,
 *          a React head component or `renderHeadTags` (a static HTML page) turns the list into real elements.
 * Boundary: a type only. A `script` tag's text is always a JSON-LD block that went through `serializeJsonLd`, so a
 *           renderer may write it as it is; every other value is plain text a renderer escapes.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decisions 4 and 7: the SEO chain and its derived fields); STA-3788.
 */

/** One element of a page's head. */
export interface HeadTag {
  /** The element's tag name. */
  readonly tag: "title" | "meta" | "link" | "script";
  /** The element's attributes by their HTML names (`property`, `content`, `rel`, `hreflang`, `media`). */
  readonly attributes: Readonly<Record<string, string>>;
  /** The text of a `title` or `script` element; absent on `meta` and `link`. */
  readonly text?: string | undefined;
}
