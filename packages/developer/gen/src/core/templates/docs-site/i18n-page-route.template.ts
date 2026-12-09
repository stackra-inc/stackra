/**
 * Stackra file contract:
 * Purpose: `I18N_PAGE_ROUTE_TEMPLATE`, the `app/routes/page.tsx` of a generated multi-language Fumadocs site: every
 *          page of every locale (a translated page is the page under `/<code>/`), in the docs layout with the
 *          navigation of the page's locale. The path `/404` with no page of its own is the 404 page: the loader
 *          answers `{ path: null }` and the component renders `NotFound`, so the prerendered `404.html` and the client
 *          at any unknown path render the same route (STA-3395, as `PAGE_ROUTE_TEMPLATE`).
 *          Each page's head (title, description, canonical, hreflang, Open Graph, the X card, theme colours and
 *          JSON-LD) comes from `app/seo.json`, which gen wrote with `@stackra/seo` (STA-3788): the loader hands the
 *          page its head and the `meta` export writes it through `<Meta />`; the 404 page is `noindex`.
 * Boundary: a constant; the loader runs only while prerendering (`ssr: false`), so `app/seo.json` stays out of the
 *           browser bundle. Emitted only when the DocsConfig sets `locales`; a single-language site keeps
 *           `PAGE_ROUTE_TEMPLATE`. Any other path with no page still throws a 404, which fails the prerender of a
 *           listed path that lost its page.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (Fumadocs docs sites); STA-3395; STA-3788.
 */

/** The emitted `app/routes/page.tsx` of a multi-language site. */
export const I18N_PAGE_ROUTE_TEMPLATE = `import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import { use } from "react";

import { Footer } from "../components/footer";
import { type HeadTag, metaOf } from "../lib/head";
import { baseOptions } from "../lib/layout";
import { localeOf } from "../lib/locale";
import { docs, source } from "../lib/source";
import { mdxComponents } from "../mdx-components";
import heads from "../seo.json";
import site from "../site.json";
import NotFound from "./not-found";

const trees = site.trees as Readonly<Record<string, typeof site.tree>>;

// Every page's head by its URL path, from @stackra/seo (read by the loader only, at prerender time).
const HEADS = heads as unknown as Readonly<Record<string, readonly HeadTag[]>>;

// The path the 404 page is prerendered from; react-router.config.ts moves its HTML to 404.html for the Worker.
const NOT_FOUND_PATH = "404";

export function loader({ params }: { readonly params: Readonly<Record<string, string | undefined>> }) {
  const slugs = (params["*"] ?? "").split("/").filter((slug) => slug.length > 0);
  const page = source.getPage(slugs);
  const url = "/" + slugs.join("/");
  if (page !== undefined) return { path: page.path, url, head: HEADS[url] ?? [] };
  // The 404 page is this route with no page (path null), not a route of its own: the Worker serves 404.html at every
  // unknown path, the client router matches that path to this same splat route and reuses this loader data, so the
  // hydrated tree is the prerendered one. root.tsx reads the null path to keep the 404 page in the default locale at
  // every path (one 404.html serves them all). A prerender answers 200 here; any other missing page stays a 404.
  if (slugs.join("/") === NOT_FOUND_PATH) return { path: null, url: "/" + NOT_FOUND_PATH, head: [] };
  throw new Response("Not found", { status: 404 });
}

/** The page's head; the 404 page (no head) stays out of search, and its title is NotFound's own. */
export function meta({
  data,
  loaderData,
}: {
  readonly data?: { readonly head?: readonly HeadTag[] };
  readonly loaderData?: { readonly head?: readonly HeadTag[] };
}) {
  const head = (loaderData ?? data)?.head;
  return head === undefined || head.length === 0 ? [{ name: "robots", content: "noindex" }] : metaOf(head);
}

function Content({ path }: { readonly path: string }) {
  const page = docs.getPage(path);
  if (page === undefined) throw new Response("Not found", { status: 404 });
  const { toc } = use(page.load());
  const Body = page.body;
  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.title}</DocsTitle>
      <DocsDescription>{page.description}</DocsDescription>
      <DocsBody>
        <Body components={mdxComponents} />
      </DocsBody>
      <Footer />
    </DocsPage>
  );
}

export default function Page({
  loaderData,
}: {
  readonly loaderData: { readonly path: string | null; readonly url: string };
}) {
  // The 404 page (see the loader): the same component the root ErrorBoundary shows for a 404 after a navigation.
  if (loaderData.path === null) return <NotFound />;
  const locale = localeOf(loaderData.url);
  return (
    <DocsLayout {...baseOptions(locale)} tree={trees[locale.code] ?? site.tree}>
      <Content path={loaderData.path} />
    </DocsLayout>
  );
}
`;
