/**
 * Stackra file contract:
 * Purpose: `SEARCH_ROUTE_TEMPLATE`, the `app/routes/search.ts` of a generated Fumadocs site: the Orama search index
 *          of every page, prerendered to the static file `/api/search` the browser searches. The index keeps every
 *          heading of every page, but only the start of each paragraph and the first paragraphs of each page, so the
 *          one file stays under Cloudflare Workers' 25 MiB limit on a served file (the Stackra docs' full-text index
 *          was 34.3 MiB with 500+ ADRs; STA-3773).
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
 * The site's react-router config fails the build when the prerendered file still exceeds the limit.
 */
export const SEARCH_ROUTE_TEMPLATE = `import { createFromSource } from "fumadocs-core/search/server";

import { source } from "../lib/source";

/**
 * Cloudflare Workers serves a static file of at most 25 MiB, and the whole index is one file (/api/search).
 * These two limits bound the text each page adds; headings are always kept in full.
 */
const MAX_CONTENT_CHARS = 240;
const MAX_CONTENTS = 24;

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
