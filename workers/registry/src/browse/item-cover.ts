/**
 * Stackra file contract:
 * Purpose: `itemCover`: the cover band at the top of an item's card (STA-3826): always the generated pattern of the
 *          item's name (`coverSvg`) with its monogram tile, and, when the package declares its own image
 *          (`stackra.cover` or `stackra.icon`, `coverPathOf`) and its scope is `open`, that image from the cover route
 *          on top: a cover fills the band, an icon takes the monogram's place in the tile. The deprecated badge sits
 *          in the band's corner, so it never changes the card's height.
 * Boundary: pure HTML; every value is escaped. The art is decorative (`aria-hidden`, empty `alt`): the name next to it
 *           says the same; only the corner badge (deprecated) is read out. A `licensed` (Pro) package never gets an
 *           `<img>`: its files are read only with a licence, so its card keeps the generated cover and the page makes
 *           no request a visitor without a licence could not make. The pattern under the image shows while it loads
 *           and if it fails, so a card never has an empty band.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 and 13); STA-3826.
 */
import { coverHref } from "#src/browse/cover-href";
import { coverPathOf } from "#src/browse/cover-path-of";
import { coverSvg } from "#src/browse/cover-svg";
import { escapeHtml } from "#src/browse/escape-html";
import { monogramOf } from "#src/browse/monogram-of";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";

/**
 * The cover band of one item's card; `badge` is HTML the caller built (the deprecated badge), placed in its corner.
 *
 * @example
 * itemCover(coreItem); // <div class="cover"><svg class="cover-art" …><span class="cover-tile" …>C</span></div>
 */
export function itemCover(item: CatalogueItem, badge = ""): string {
  const declared =
    item.access === "open" && item.latest !== null ? coverPathOf(item.stackra) : null;
  const src = declared === null || item.latest === null ? "" : coverHref(item.name, item.latest);
  const image =
    declared?.role === "cover"
      ? `<img class="cover-img" src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async">`
      : "";
  // The tile holds the declared icon, else the monogram. A failed icon load (empty `alt`) leaves an empty tile.
  const tile =
    declared?.role === "icon"
      ? `<img class="cover-icon" src="${escapeHtml(src)}" alt="" width="40" height="40" loading="lazy" decoding="async">`
      : escapeHtml(monogramOf(item.name));
  const corner = badge === "" ? "" : `<span class="cover-corner">${badge}</span>`;
  return `<div class="cover">${coverSvg(item.name)}${image}<span class="cover-tile${declared?.role === "icon" ? " has-icon" : ""}" dir="ltr" aria-hidden="true">${tile}</span>${corner}</div>`;
}
