/**
 * Stackra file contract:
 * Purpose: `SEARCH_ROUTE_TEMPLATE`, the `app/routes/search.ts` of a generated Fumadocs site: the Orama search index
 *          of every page, prerendered to the static file `/api/search` the browser searches. The index keeps every
 *          heading of every page, but only the start of each paragraph and the first paragraphs of each page, and
 *          builds no sort tables (nothing sorts results by a field), so the one file stays well under Cloudflare
 *          Workers' 25 MiB limit on a served file (the Stackra docs' full-text index was 34.3 MiB with 500+ ADRs;
 *          STA-3773).
 * Boundary: a constant; no search service and no runtime (ADR 0514; research R6).
 * Runtime: isomorphic
 * Governing contract: ADR 0514; STA-2026; STA-3773.
 */

/**
 * The emitted `app/routes/search.ts`.
 *
 * It replaces Fumadocs' default index builder (which stores each page's full structured text) with one that:
 * - keeps the page's title, description, URL and every heading, so a search still finds every section by its name;
 * - cuts each paragraph to its first `MAX_CONTENT_CHARS` characters (ellipsis added);
 * - keeps at most the first `MAX_CONTENTS` paragraphs of a page.
 * It also turns off the search engine's sort tables: Fumadocs ranks results by relevance and never sorts by a field,
 * and the tables were a quarter of the file. Measured on the Stackra docs (627 pages): 29.2 MiB with every paragraph,
 * 19.7 MiB with 24 paragraphs of a page and the sort tables, 9.0 MiB with 8 paragraphs and none; searches in English
 * and Arabic still find the same top pages.
 * The site's react-router config fails the build when any built file still reaches the limit.
 */
export const SEARCH_ROUTE_TEMPLATE = `import { createFromSource } from "fumadocs-core/search/server";

import { source } from "../lib/source";

/**
 * Cloudflare Workers serves a static file of at most 25 MiB, and the whole index is one file (/api/search).
 * These two limits bound the text each page adds; headings are always kept in full. Eight paragraphs keep a page's
 * opening (its summary and context) searchable and leave the index under half the limit as the docs grow.
 */
const MAX_CONTENT_CHARS = 240;
const MAX_CONTENTS = 8;

/** The shape Fumadocs' structure step produces for a page: its headings and its paragraphs under them. */
interface Structured {
  readonly headings: { id: string; content: string }[];
  readonly contents: { heading: string | undefined; content: string }[];
}

/** What a page from the docs source may carry: the structured text directly, lazily, or behind load(). */
interface PageData {
  readonly title?: string;
  readonly description?: string;
  readonly structuredData?: Structured | (() => Promise<Structured>);
  readonly load?: () => Promise<{ structuredData: Structured }>;
}

const server = createFromSource(source, {
  language: "english",
  // Results are ranked by relevance, never sorted by a field, so the index builds and ships no sort tables.
  sort: { enabled: false },
  async buildIndex(page) {
    const data = page.data as unknown as PageData;
    const full =
      typeof data.structuredData === "function"
        ? await data.structuredData()
        : (data.structuredData ?? (await data.load?.())?.structuredData);
    if (full === undefined) throw new Error("no structured text to index for " + page.url);
    return {
      id: page.url,
      url: page.url,
      title: data.title ?? page.url,
      description: data.description,
      structuredData: {
        headings: full.headings,
        contents: full.contents.slice(0, MAX_CONTENTS).map(({ heading, content }) => ({
          heading,
          content: content.length > MAX_CONTENT_CHARS ? content.slice(0, MAX_CONTENT_CHARS) + "…" : content,
        })),
      },
    };
  },
});

export function loader() {
  return server.staticGET();
}
`;
