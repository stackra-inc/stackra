/**
 * Stackra file contract:
 * Purpose: `handleBrowseScope`: `GET /@<scope>` (and under `/ar`) for a browser: one namespace's page, scope-first:
 *          its header panel in the product's own branding (logo, colours, docs, GitHub and gallery links, owner team),
 *          a health line (items, last update, deprecations, signed with provenance), the copy-able `.npmrc` for the
 *          host it was served on, one tab per kind with its count, and its items grouped by category, each with its
 *          kind's action (`itemAction`). `?q=` searches the namespace, `?kind=` picks a tab. Also answers `/` on a
 *          host whose `/` opens the namespace (`root`).
 * Boundary: reads the public scopes and the catalogue only: an `internal` or unknown scope is the HTML 404, the same
 *           with or without a token; no `name_rules` name is listed. Every branding value comes from the scope's
 *           display configuration, checked by `scopeBrandOf`. Public metadata, publicly cached, `Vary: accept`.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 to 13); ADR 0461 (decision 3); ADR 0527 (namespaces as data); STA-3774.
 */
import { browseNotFound } from "#src/browse/browse-not-found";
import { browsePage } from "#src/browse/browse-page";
import { catalogueRows } from "#src/browse/catalogue-rows";
import { countText } from "#src/browse/count-text";
import { copyBlock } from "#src/browse/copy-block";
import { dateOf } from "#src/browse/date-of";
import { escapeHtml } from "#src/browse/escape-html";
import { filtersOf } from "#src/browse/filters-of";
import { withFilters } from "#src/browse/with-filters";
import { homeHrefOf } from "#src/browse/home-href";
import { itemCard } from "#src/browse/item-card";
import { kindLabel } from "#src/browse/kind-label";
import { orderKinds } from "#src/browse/order-kinds";
import { kindNav } from "#src/browse/kind-nav";
import { localePath } from "#src/browse/locale-path";
import { npmrcOf } from "#src/browse/npmrc-of";
import { scopeBrandsOf } from "#src/browse/scope-brands";
import { scopeLogo } from "#src/browse/scope-logo";
import { scopeStyle } from "#src/browse/scope-style";
import { itemOf } from "#src/catalogue/item-of";
import { publicCache } from "#src/catalogue/public-cache";
import { BROWSE_CATEGORIES_AR } from "#src/constants/browse-categories-ar.constant";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/** How the page was reached. */
interface ScopePageOptions {
  /** True when this is a host's `/` (the namespace's home host), so links and the search stay on `/`. */
  readonly root?: boolean;
  /** The namespaces already read by the caller, so the page reads them once. */
  readonly brands?: readonly ScopeBrand[];
}

/** The group key of an item: its category, else its kind when it is not a plain package, else "". */
const groupOf = (item: CatalogueItem): string => {
  const category = item.stackra.category;
  if (typeof category === "string" && category !== "") return category;
  return item.kind === "package" ? "" : item.kind;
};

/** A group key's heading in a locale. */
const groupLabel = (key: string, locale: BrowseLocale, brand: ScopeBrand): string => {
  if (key === "") return BROWSE_MESSAGES[locale].other;
  if (
    brand.kinds[key] !== undefined ||
    ["skill", "agent", "mcp", "plugin", "template"].includes(key)
  )
    return kindLabel(key, locale, brand);
  if (locale === "ar") return BROWSE_CATEGORIES_AR[key] ?? key;
  const words = key.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The items grouped by category, groups by name with "Other" last, items by name. */
const sectionsOf = (
  items: readonly CatalogueItem[],
  locale: BrowseLocale,
  brand: ScopeBrand,
): string => {
  const groups = new Map<string, CatalogueItem[]>();
  for (const item of items) groups.set(groupOf(item), [...(groups.get(groupOf(item)) ?? []), item]);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const keys = [...groups.keys()].sort((a, b) =>
    a === "" ? 1 : b === "" ? -1 : a.localeCompare(b),
  );
  return keys
    .map((key) => {
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy built here; toSorted is ES2023 and the base lib is ES2022
      const own = [...(groups.get(key) ?? [])].sort((a, b) => a.name.localeCompare(b.name));
      const id = `group-${key || "other"}`;
      return `<section class="group" aria-labelledby="${escapeHtml(id)}">
<h2 id="${escapeHtml(id)}">${escapeHtml(groupLabel(key, locale, brand))} <span>${own.length}</span></h2>
<ul class="cards">${own.map((item) => itemCard(item, locale, brand)).join("\n")}</ul>
</section>`;
    })
    .join("\n");
};

/** Whether an item matches free text (its name or description), case-insensitively, as the catalogue's LIKE does. */
const matches = (item: CatalogueItem, query: string): boolean => {
  const needle = query.toLowerCase();
  return (
    item.name.toLowerCase().includes(needle) ||
    (item.description ?? "").toLowerCase().includes(needle)
  );
};

/** The namespace's header panel: logo, name, access, description, health line and links. */
const header = (
  brand: ScopeBrand,
  items: readonly CatalogueItem[],
  locale: BrowseLocale,
): string => {
  const text = BROWSE_MESSAGES[locale];
  const updated = items.reduce<string | null>(
    (latest, item) => (latest === null || item.publishedAt > latest ? item.publishedAt : latest),
    null,
  );
  const deprecated = items.filter((item) => item.deprecated !== null).length;
  const health = [
    `<span>${escapeHtml(countText(brand.items, locale))}</span>`,
    updated === null
      ? ""
      : `<span>${escapeHtml(text.updated.replace("{date}", dateOf(updated, locale)))}</span>`,
    deprecated === 0
      ? ""
      : `<span class="warn">${escapeHtml(text.deprecatedCount.replace("{n}", String(deprecated)))}</span>`,
    brand.items === 0
      ? `<span class="badge soon">${escapeHtml(text.comingSoon)}</span>`
      : `<span>${escapeHtml(text.signed)}</span>`,
  ].filter((part) => part !== "");
  const links = [
    brand.docsUrl === null
      ? ""
      : `<a href="${escapeHtml(brand.docsUrl)}">${escapeHtml(text.docs)}</a>`,
    brand.githubUrl === null
      ? ""
      : `<a href="${escapeHtml(brand.githubUrl)}">${escapeHtml(text.github)}</a>`,
    brand.galleryUrl === null
      ? ""
      : `<a href="${escapeHtml(brand.galleryUrl)}">${escapeHtml(text.gallery)}</a>`,
    brand.owner === null
      ? ""
      : `<span>${escapeHtml(text.owner)}: <bdi>${escapeHtml(brand.owner)}</bdi></span>`,
  ].filter((part) => part !== "");
  const access =
    brand.access === "open"
      ? `<span class="badge">${escapeHtml(text.open)}</span>`
      : `<span class="badge pro">${escapeHtml(text.licensed)}</span>`;
  return `<section class="scope-hero${brand.paper === null ? "" : " branded"}">
${scopeLogo(brand, locale)}
<div>
<h1 tabindex="-1"><bdi>${escapeHtml(brand.title[locale])}</bdi> <span class="scope-id" dir="ltr">${escapeHtml(brand.scope)}</span> ${access}</h1>
${brand.description === null ? "" : `<p class="lead">${escapeHtml(brand.description[locale])}</p>`}
<p class="health">${health.join("")}</p>
${links.length === 0 ? "" : `<p class="links">${links.join("")}</p>`}
</div>
</section>`;
};

/**
 * One namespace's page, or the HTML 404 for an internal or unknown scope.
 *
 * @example
 * await handleBrowseScope(deps, new URL("https://npm.figentra.com/@stackra?kind=skill"), "en", "@stackra");
 */
export async function handleBrowseScope(
  deps: RegistryDeps,
  url: URL,
  locale: BrowseLocale,
  scope: string,
  options: ScopePageOptions = {},
): Promise<Response> {
  const text = BROWSE_MESSAGES[locale];
  const brands = options.brands ?? (await scopeBrandsOf(deps));
  const home = homeHrefOf(deps.settings, brands, url.hostname, locale);
  const path = options.root === true ? "/" : `/${scope}`;
  const brand = brands.find((candidate) => candidate.scope === scope);
  if (brand === undefined)
    return browseNotFound(locale, path, deps.settings.host, { what: "scope", home });

  const { query, kind } = filtersOf(url);
  const rows = await catalogueRows(deps, { q: null, scope, kind: null });
  const tags = await deps.store.distTagsOf(rows.map((row) => row.name));
  const all = rows.map((row) => itemOf(row, tags[row.name] ?? {}));
  const shown = all.filter(
    (item) => (kind === null || item.kind === kind) && (query === "" || matches(item, query)),
  );

  const here = localePath(locale, path);
  const kinds = orderKinds([...Object.keys(brand.counts), ...Object.keys(brand.kinds)]);
  const tabs =
    kinds.length === 0
      ? ""
      : kindNav({
          locale,
          style: "tabs",
          kinds: kinds.map((name) => [name, brand.counts[name] ?? 0] as const),
          total: brand.items,
          active: kind,
          hrefOf: (next) => withFilters(here, query, next),
          brand,
        });
  const empty =
    brand.items === 0
      ? text.emptyScope
      : shown.length > 0
        ? null
        : query === ""
          ? text.emptyKind
          : text.noResults.replace("{q}", query);

  const crumbs = `<p class="small crumbs"><a href="${escapeHtml(home)}">${escapeHtml(text.title)}</a> <span aria-hidden="true">/</span> <bdi dir="ltr">${escapeHtml(scope)}</bdi></p>`;
  const install = `<section class="scope-install" aria-labelledby="install"><h2 id="install">${escapeHtml(text.install)}</h2>
<p class="small">${escapeHtml(text.installOpen)}</p>
${brand.access === "open" ? "" : `<p class="small">${escapeHtml(text.installPro)}</p>`}
${copyBlock(npmrcOf(scope, brand.access, deps.settings.host), locale)}</section>`;
  // The namespace's colours reach its header panel, tabs, cards and "use" buttons through one wrapper.
  const style = scopeStyle(brand);
  const body = `<div class="scope-page"${style === "" ? "" : ` style="${escapeHtml(style)}"`}>
${crumbs}
${header(brand, all, locale)}
${install}
${tabs}
${empty === null ? sectionsOf(shown, locale, brand) : `<p class="note">${escapeHtml(empty)}</p>`}
</div>`;

  const title = [
    query,
    kind === null ? "" : kindLabel(kind, locale, brand),
    brand.title[locale],
    text.title,
  ]
    .filter((part) => part !== "")
    .join(" · ");
  return browsePage({
    locale,
    title,
    body,
    query,
    path: withFilters(path, query, kind),
    status: 200,
    headers: { ...publicCache(deps), vary: "accept" },
    host: deps.settings.host,
    home,
    searchAction: here,
    searchLabel: text.searchIn.replace("{scope}", brand.title[locale]),
    searchHidden: kind === null ? {} : { kind },
    docsUrl: brand.docsUrl,
  });
}
