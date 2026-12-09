/**
 * Stackra file contract:
 * Purpose: `handleBrowseList`: `GET /` and `GET /ar/` for a browser: the Figentra Registry home. Without a filter it
 *          shows one card per public namespace (logo, one line, item counts per kind, open, proprietary or licensed,
 *          "coming soon" when it has no item yet) and the kind chips; with `?q=` or `?kind=` it shows the matching
 *          items of every namespace, grouped by namespace, each card with its namespace's action and colours. Every
 *          card, namespace or item, has the same fixed bands (cover, body, footer; STA-3826). On a host whose `/`
 *          opens a namespace (`display.hosts`, such as npm.stackra.figentra.com for `@stackra`) it answers that
 *          namespace's page instead, in place (no redirect).
 * Boundary: reads the public scopes and the catalogue only, so it shows exactly what `/-/stackra/v1/catalogue` lists:
 *           no `internal` scope and no `name_rules` name. The namespace list is data (`scopes` rows), never code.
 *           Public metadata, publicly cached, `Vary: accept` because `/` answers JSON to a non-browser client.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 to 13); ADR 0461 (decision 3); ADR 0527 (namespaces as data); STA-1608
 *                     spec FR-001, FR-002, FR-007; STA-3774; STA-3826 (equal cards, covers).
 */
import { accessBadge } from "#src/browse/access-badge";
import { browsePage } from "#src/browse/browse-page";
import { catalogueRows } from "#src/browse/catalogue-rows";
import { countText } from "#src/browse/count-text";
import { coverSvg } from "#src/browse/cover-svg";
import { escapeHtml } from "#src/browse/escape-html";
import { filtersOf } from "#src/browse/filters-of";
import { withFilters } from "#src/browse/with-filters";
import { handleBrowseScope } from "#src/browse/handle-browse-scope";
import { homeScopeOf } from "#src/browse/home-scope-of";
import { scopeBrandsOf } from "#src/browse/scope-brands";
import { itemCard } from "#src/browse/item-card";
import { kindLabel } from "#src/browse/kind-label";
import { orderKinds } from "#src/browse/order-kinds";
import { kindNav } from "#src/browse/kind-nav";
import { localePath } from "#src/browse/locale-path";
import { scopeLogo } from "#src/browse/scope-logo";
import { scopeStyle } from "#src/browse/scope-style";
import { itemOf } from "#src/catalogue/item-of";
import { publicCache } from "#src/catalogue/public-cache";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * One namespace's card on the home page, in the same four bands as an item's card (STA-3826), so every namespace card
 * is the same size: the cover (the namespace's generated pattern in its accent, with its logo tile), the body (name,
 * scope, a description clamped to two lines, the counts per kind), and the footer pinned to the bottom (access badge,
 * item count, "coming soon"). The card's `style` carries the namespace's colours to its cover and accent.
 */
const scopeCard = (brand: ScopeBrand, locale: BrowseLocale): string => {
  const text = BROWSE_MESSAGES[locale];
  const style = scopeStyle(brand);
  const kinds = orderKinds(Object.keys(brand.counts))
    .map(
      (kind) =>
        `<li>${escapeHtml(kindLabel(kind, locale, brand))} <span class="count" dir="ltr">${brand.counts[kind] ?? 0}</span></li>`,
    )
    .join("");
  const access = accessBadge(brand, locale);
  return `<li class="card scope-card"${style === "" ? "" : ` style="${escapeHtml(style)}"`}>
<div class="cover">${coverSvg(brand.scope)}${scopeLogo(brand, locale)}</div>
<div class="body">
<a class="name" href="${escapeHtml(localePath(locale, `/${brand.scope}`))}"><bdi>${escapeHtml(brand.title[locale])}</bdi></a>
<span class="scope-id" dir="ltr">${escapeHtml(brand.scope)}</span>
<p class="summary">${brand.description === null ? "" : escapeHtml(brand.description[locale])}</p>
${kinds === "" ? "" : `<ul class="kind-counts">${kinds}</ul>`}
</div>
<div class="foot">${access}<span>${escapeHtml(countText(brand.items, locale))}</span>${brand.items === 0 ? `<span class="badge soon">${escapeHtml(text.comingSoon)}</span>` : ""}</div>
</li>`;
};

/** The search results of every namespace, grouped by namespace in home-page order. */
const resultSections = (
  brands: readonly ScopeBrand[],
  items: readonly CatalogueItem[],
  locale: BrowseLocale,
): string =>
  brands
    .map((brand) => {
      const own = items.filter((item) => item.scope === brand.scope);
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the filtered copy built here; toSorted is ES2023 and the base lib is ES2022
      own.sort((a, b) => a.name.localeCompare(b.name));
      if (own.length === 0) return "";
      const id = `scope-${brand.scope.slice(1)}`;
      // The namespace's colours reach its cards' covers and "use" links, as on its own page.
      const style = scopeStyle(brand);
      return `<section class="group" aria-labelledby="${escapeHtml(id)}"${style === "" ? "" : ` style="${escapeHtml(style)}"`}>
<h2 id="${escapeHtml(id)}"><a href="${escapeHtml(localePath(locale, `/${brand.scope}`))}">${escapeHtml(brand.title[locale])}</a> <span>${own.length}</span></h2>
<ul class="cards">${own.map((item) => itemCard(item, locale, brand)).join("\n")}</ul>
</section>`;
    })
    .join("\n");

/**
 * The home page, or the namespace page a host's `/` opens.
 *
 * @example
 * await handleBrowseList(deps, new URL("https://npm.figentra.com/?q=config"), "en");
 */
export async function handleBrowseList(
  deps: RegistryDeps,
  url: URL,
  locale: BrowseLocale,
): Promise<Response> {
  const brands = await scopeBrandsOf(deps);
  const own = homeScopeOf(brands, deps.settings.hosts, url.hostname);
  if (own !== null) return handleBrowseScope(deps, url, locale, own.scope, { root: true, brands });

  const text = BROWSE_MESSAGES[locale];
  const { query, kind } = filtersOf(url);
  const home = localePath(locale, "/");
  const totals: Record<string, number> = {};
  for (const brand of brands)
    for (const [name, count] of Object.entries(brand.counts))
      totals[name] = (totals[name] ?? 0) + count;
  const total = Object.values(totals).reduce((sum, count) => sum + count, 0);
  const chips = kindNav({
    locale,
    style: "chips",
    kinds: orderKinds(Object.keys(totals)).map((name) => [name, totals[name] ?? 0] as const),
    total,
    active: kind,
    hrefOf: (name) => withFilters(home, query, name),
  });

  let content: string;
  if (query === "" && kind === null) {
    content = `<h2 class="section-label">${escapeHtml(text.namespaces)} <span>${brands.length}</span></h2>
<ul class="cards scopes">${brands.map((brand) => scopeCard(brand, locale)).join("\n")}</ul>`;
  } else {
    const rows = await catalogueRows(deps, { q: query === "" ? null : query, scope: null, kind });
    const tags = await deps.store.distTagsOf(rows.map((row) => row.name));
    const items = rows.map((row) => itemOf(row, tags[row.name] ?? {}));
    content =
      items.length === 0
        ? `<p class="note">${escapeHtml(query === "" ? text.emptyKind : text.noResults.replace("{q}", query))}</p>`
        : resultSections(brands, items, locale);
  }

  const counts = `${text.namespaceCount.replace("{n}", String(brands.length))} · ${countText(total, locale)}`;
  const body = `<h1 tabindex="-1">${escapeHtml(text.title)}</h1>
<p class="lead">${escapeHtml(text.tagline)} <span class="muted">${escapeHtml(counts)}</span></p>
${chips}
${content}`;
  const filtered = withFilters("/", query, kind);
  const label = kind === null ? "" : kindLabel(kind, locale);
  return browsePage({
    locale,
    title: [query, label, text.title].filter((part) => part !== "").join(" · "),
    body,
    query,
    path: filtered,
    status: 200,
    headers: { ...publicCache(deps), vary: "accept" },
    host: deps.settings.host,
    home,
    searchHidden: kind === null ? {} : { kind },
  });
}
