/**
 * Stackra file contract:
 * Purpose: `searchUiCatalogue(rows, query, options)`, the ranking behind `stackra mcp`'s `ui_search` (STA-3297): every
 *          word of the query is scored against a component's export name, parts, title, keywords and description, so
 *          "busy button" finds Button and "approve tool call" finds ApprovalCard; ties keep the catalogue's order.
 * Boundary: pure over the index rows; no I/O, so it stays in the bundle-safe `.` entry.
 * Runtime: isomorphic
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11 (an agent searches the docs over the developer MCP).
 */
import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";
import type { UiSearchHit } from "#core/types/ui-search-hit.type";
import type { UiSearchOptions } from "#core/types/ui-search-options.type";

/** How much a word is worth by where it is found; a whole-name match outranks everything else. */
const WEIGHT = { name: 12, part: 8, title: 6, keyword: 5, description: 2 } as const;

/**
 * The lower-case words of `text`; a camel-case name splits too, so `ApprovalCard` holds "approval" and "card".
 *
 * @param text - any text.
 * @returns its words.
 */
const wordsOf = (text: string): string[] =>
  text
    .replaceAll(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Scores one row against the query words.
 *
 * @param row - the component.
 * @param query - the query's words.
 * @param whole - the query as one lower-case string, without spaces.
 * @returns the score; 0 when no word matched.
 */
function scoreOf(row: UiCatalogueRow, query: readonly string[], whole: string): number {
  const name = row.name.toLowerCase();
  let score = name === whole || row.slug === whole ? 100 : 0;
  const names = new Set(wordsOf(row.name));
  const parts = new Set(row.parts.flatMap(wordsOf));
  const title = new Set(wordsOf(row.title));
  const keywords = new Set(row.keywords.flatMap(wordsOf));
  const description = new Set(wordsOf(row.description));
  for (const word of query) {
    // a prefix counts as well, so "chart" finds "charts" and "approv" finds "approval"
    const has = (set: ReadonlySet<string>) =>
      set.has(word) || [...set].some((candidate) => candidate.startsWith(word));
    if (has(names)) score += WEIGHT.name;
    else if (has(parts)) score += WEIGHT.part;
    if (has(title)) score += WEIGHT.title;
    if (has(keywords)) score += WEIGHT.keyword;
    if (has(description)) score += WEIGHT.description;
  }
  return score;
}

/**
 * Searches the catalogue index.
 *
 * @param rows - the index rows, in catalogue order.
 * @param query - free text: a component name, a part, or what it should do.
 * @param options - a platform, a category and the hit limit (10 by default).
 * @returns the best hits first; empty when nothing matched.
 * @example
 * searchUiCatalogue(index.components, "approve a tool call", { platform: "react" })[0]?.name; // "ApprovalCard"
 */
export function searchUiCatalogue(
  rows: readonly UiCatalogueRow[],
  query: string,
  options: UiSearchOptions = {},
): UiSearchHit[] {
  // one- and two-letter words ("a", "to") match almost every description, so they do not count (review L2)
  const words = wordsOf(query).filter((word) => word.length >= 3);
  const whole = query.toLowerCase().replaceAll(/\s+/g, "");
  const limit = options.limit ?? 10;
  return (
    rows
      .filter((row) => !options.platform || row.platforms.includes(options.platform))
      .filter((row) => !options.category || row.category === options.category)
      .map((row, order) => ({ row, order, score: scoreOf(row, words, whole) }))
      .filter((hit) => hit.score > 0)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .slice(0, limit)
      .map(({ row, score }) => ({ ...row, score }))
  );
}
