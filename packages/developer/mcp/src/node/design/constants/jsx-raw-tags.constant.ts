/**
 * Stackra file contract:
 * Purpose: `JSX_RAW_TAGS`, the HTML and SVG element names. Only these are raw elements, so a type argument such as
 *          `Promise<void>` or `Array<Approval>` is never read as an element, and a board's `<div>` is.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** HTML and SVG tag names. */
export const JSX_RAW_TAGS: ReadonlySet<string> = new Set(
  (
    "a abbr address area article aside audio b base bdi bdo blockquote body br button canvas caption cite code col " +
    "colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 " +
    "h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link main map mark menu meta " +
    "meter nav noscript object ol optgroup option output p picture pre progress q rp rt ruby s samp script search " +
    "section select slot small source span strong style sub summary sup table tbody td template textarea tfoot th " +
    "thead time title tr track u ul var video wbr svg g path circle ellipse line polygon polyline rect text tspan " +
    "textPath defs use symbol clipPath mask pattern linearGradient radialGradient stop image foreignObject marker " +
    "filter desc animate animateTransform"
  ).split(" "),
);
