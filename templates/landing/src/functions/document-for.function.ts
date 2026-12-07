/**
 * Stackra file contract:
 * Purpose: `documentFor(path, edge, pages)`, the experience document the landing shell draws at `path`: the one the
 *          edge wrote into the page (it is for the requested path), else the one a bundle gave for that path (the
 *          app's seed content, which gen bundles from `surfaces.landing.content`), else none.
 * Boundary: pure. The edge's document is used only on the path the page was served for (`servedPath`), so a client
 *           side move to another path never shows the first page's document there.
 * Runtime: browser
 * Governing contract: ADR 0440 (decisions 3 and 5); ADR 0436 (amendment of 2026-12-08).
 */
import { pathKey } from "#src/functions/path-key.function";

/**
 * The document for `path`, or `undefined`.
 *
 * @param path - the path being drawn.
 * @param edge - the document the edge wrote, with the path the page was served for; `null` when there is none.
 * @param pages - the documents the bundles gave, by `pathKey`.
 * @example
 * documentFor("/", { servedPath: "/", document: null }, { "/": home }); // home
 */
export function documentFor(
  path: string,
  edge: { readonly servedPath: string; readonly document: unknown },
  pages: Readonly<Record<string, unknown>>,
): unknown {
  const key = pathKey(path);
  if (edge.document !== null && edge.document !== undefined && pathKey(edge.servedPath) === key)
    return edge.document;
  return Object.hasOwn(pages, key) ? pages[key] : undefined;
}
