/**
 * Stackra file contract:
 * Purpose: `accessBadge`: a namespace's access badge on its home card and its page header: "Licensed" for a
 *          `licensed` scope, "Proprietary" for an `open` scope whose licence rule is `commercial` (anyone may
 *          install, all rights reserved, such as `@tanel`), and "Open" only for an `open`, open-source scope.
 * Boundary: pure HTML; the label is escaped. It reads the scope row's rules (data), never a scope name, so a
 *           proprietary scope can never read as open source.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 10); STA-3774 (migration 0020).
 */
import { escapeHtml } from "#src/browse/escape-html";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * The access badge of one namespace.
 *
 * @example
 * accessBadge(tanel, "en"); // '<span class="badge">Proprietary</span>'
 */
export function accessBadge(brand: ScopeBrand, locale: BrowseLocale): string {
  const text = BROWSE_MESSAGES[locale];
  if (brand.access === "licensed")
    return `<span class="badge pro">${escapeHtml(text.licensed)}</span>`;
  // An open read rule says who may install, not the licence: a commercial rule is never shown as "Open".
  return `<span class="badge">${escapeHtml(brand.licence === "commercial" ? text.proprietary : text.open)}</span>`;
}
