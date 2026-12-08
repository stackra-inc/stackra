/**
 * Stackra file contract:
 * Purpose: `scopeLogo`: a namespace's logo tile: its SVG, else its text fallback, coloured by the namespace's ink and
 *          paper (`--scope-ink`, `--scope-paper`) through the page CSS.
 * Boundary: pure HTML. The SVG was checked by `scopeBrandOf` (inline, script-free, no external reference), so it
 *           cannot break the page's CSP or make a request; the text is escaped.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3774.
 */
import { escapeHtml } from "#src/browse/escape-html";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * A namespace's logo tile; decorative, as the namespace's name is always next to it.
 *
 * @example
 * scopeLogo(stackra, "en"); // <span class="scope-logo" aria-hidden="true"><svg …></span>
 */
export const scopeLogo = (brand: ScopeBrand, locale: BrowseLocale): string =>
  brand.logoSvg === null
    ? `<span class="scope-logo text" aria-hidden="true"><span>${escapeHtml(brand.logoText[locale])}</span></span>`
    : `<span class="scope-logo" aria-hidden="true">${brand.logoSvg}</span>`;
