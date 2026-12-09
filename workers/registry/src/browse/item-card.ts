/**
 * Stackra file contract:
 * Purpose: `itemCard`: one item's card in the browser (STA-3826), in four fixed bands so every card in a grid is the
 *          same size and every footer sits on the same line:
 *          1. the cover (`itemCover`): the package's own image, or a generated pattern and monogram in the namespace's
 *             accent, with the deprecated badge in its corner;
 *          2. the body: the name (one line, linking to the item's page) and a short summary (`summaryOf`, clamped
 *             to three lines by the page CSS);
 *          3. the action (`itemAction`): one install row with an icon Copy button, or the namespace's "use" link;
 *          4. the footer: the latest version, the kind badge, the licence badge (open, Pro or proprietary,
 *             `licenceTierOf`) and the date of the last change.
 * Boundary: pure HTML; every value is escaped. The name link covers the card; the action sits above it, so its
 *           button and link stay clickable. The full description is on the package page, never in the card.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 11 to 13); STA-1608; STA-3774; STA-3826.
 */
import { dateOf } from "#src/browse/date-of";
import { escapeHtml } from "#src/browse/escape-html";
import { installRow } from "#src/browse/install-row";
import { itemAction } from "#src/browse/item-action";
import { itemCover } from "#src/browse/item-cover";
import { licenceTierOf } from "#src/browse/licence-tier-of";
import { localePath } from "#src/browse/locale-path";
import { summaryOf } from "#src/browse/summary-of";
import { BROWSE_KIND_NAMES } from "#src/constants/browse-kind-names.constant";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * One item's card; `brand` (its namespace) picks the kind's action and the licence rule. Without it, the card offers
 * `pnpm add <name>` and reads the licence from the item alone.
 *
 * @example
 * itemCard(coreItem, "en", stackra); // <li class="card item-card"><div class="cover">…</div><div class="body"><a class="name" …
 */
export function itemCard(item: CatalogueItem, locale: BrowseLocale, brand?: ScopeBrand): string {
  const text = BROWSE_MESSAGES[locale];
  const href = localePath(locale, `/package/${item.name}`);
  const summary = summaryOf(item);
  const deprecated =
    item.deprecated === null
      ? ""
      : `<span class="badge warn">${escapeHtml(text.deprecated)}</span>`;

  // Footer: version, kind, licence, date. Each is one short token, so the footer is always one line.
  const kind = BROWSE_KIND_NAMES[item.kind]?.[locale] ?? item.kind;
  const tier = licenceTierOf(item, brand);
  const licence = `<span class="badge licence ${tier}">${escapeHtml(text[tier])}</span>`;
  const version =
    item.latest === null
      ? ""
      : `<span class="version" dir="ltr">v${escapeHtml(item.latest)}</span>`;
  const date = `<time datetime="${escapeHtml(item.publishedAt)}" title="${escapeHtml(text.updatedOn)}">${escapeHtml(dateOf(item.publishedAt, locale))}</time>`;

  const action =
    brand === undefined
      ? `<div class="action">${installRow({
          shown: `pnpm add ${item.name}`,
          label: text.copyInstall.replace("{name}", item.name),
          locale,
        })}</div>`
      : itemAction(item, brand, locale);

  // `title` on the name shows the whole name when a long one is cut with an ellipsis.
  return `<li class="card item-card">
${itemCover(item, deprecated)}
<div class="body">
<a class="name" href="${escapeHtml(href)}" title="${escapeHtml(item.name)}"><bdi>${escapeHtml(item.name)}</bdi></a>
<p class="summary" lang="en" dir="auto">${summary === null ? "" : escapeHtml(summary)}</p>
</div>
${action}
<div class="foot">${version}<span class="badge kind">${escapeHtml(kind)}</span>${licence}${date}</div>
</li>`;
}
