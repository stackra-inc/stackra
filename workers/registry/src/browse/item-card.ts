/**
 * Stackra file contract:
 * Purpose: `itemCard`: one item's card in the browser: its name (linking to its page), description, latest version,
 *          kind (when it is not a plain package), Pro and deprecated badges, and, on a namespace page, its action
 *          (`itemAction`).
 * Boundary: pure HTML; every value is escaped. The name link covers the card; the action sits above it, so its
 *           button and link stay clickable.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 11 to 13); STA-1608; STA-3774.
 */
import { escapeHtml } from "#src/browse/escape-html";
import { itemAction } from "#src/browse/item-action";
import { kindLabel } from "#src/browse/kind-label";
import { localePath } from "#src/browse/locale-path";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * One item's card; `brand` adds the namespace's action for the item's kind.
 *
 * @example
 * itemCard(coreItem, "en"); // <li class="card"><a class="name" href="/package/@stackra/core">…
 */
export function itemCard(item: CatalogueItem, locale: BrowseLocale, brand?: ScopeBrand): string {
  const text = BROWSE_MESSAGES[locale];
  const href = localePath(locale, `/package/${item.name}`);
  const badges = [
    item.kind === "package"
      ? ""
      : `<span class="badge kind">${escapeHtml(kindLabel(item.kind, locale, brand))}</span>`,
    item.access === "licensed" ? `<span class="badge pro">${escapeHtml(text.pro)}</span>` : "",
    item.deprecated === null
      ? ""
      : `<span class="badge warn">${escapeHtml(text.deprecated)}</span>`,
  ].join("");
  return `<li class="card">
<a class="name" href="${escapeHtml(href)}"><bdi>${escapeHtml(item.name)}</bdi></a>
${item.description === null ? "" : `<p lang="en" dir="auto">${escapeHtml(item.description)}</p>`}
<div class="meta">${item.latest === null ? "" : `<span dir="ltr">v${escapeHtml(item.latest)}</span>`}${badges}</div>
${brand === undefined ? "" : itemAction(item, brand, locale)}
</li>`;
}
