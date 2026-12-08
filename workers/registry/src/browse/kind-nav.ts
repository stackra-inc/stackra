/**
 * Stackra file contract:
 * Purpose: `kindNav`: the kind filter of a page: "All" and one entry per kind with its count, as plain links (tabs on
 *          a namespace page, chips on the home page), the current one marked `aria-current="page"`.
 * Boundary: pure HTML; links only, so it works without the page script and every filter has its own URL.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-3774.
 */
import { escapeHtml } from "#src/browse/escape-html";
import { kindLabel } from "#src/browse/kind-label";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/** What the filter shows. */
interface KindNavInput {
  readonly locale: BrowseLocale;
  /** `tabs` on a namespace page, `chips` on the home page. */
  readonly style: "tabs" | "chips";
  /** Kinds in display order, each with its count. */
  readonly kinds: readonly (readonly [kind: string, count: number])[];
  /** The total for "All". */
  readonly total: number;
  /** The kind shown now, or null for all. */
  readonly active: string | null;
  /** The link of a kind (null for all). */
  readonly hrefOf: (kind: string | null) => string;
  /** The namespace whose tab labels apply, if any. */
  readonly brand?: ScopeBrand;
}

/**
 * The kind filter.
 *
 * @example
 * kindNav({ locale: "en", style: "tabs", kinds: [["package", 3]], total: 3, active: null, hrefOf: (k) => k ?? "/" });
 */
export function kindNav(input: KindNavInput): string {
  const text = BROWSE_MESSAGES[input.locale];
  const entry = (kind: string | null, label: string, count: number): string => {
    const current = kind === input.active ? ' aria-current="page"' : "";
    return `<li><a href="${escapeHtml(input.hrefOf(kind))}"${current}>${escapeHtml(label)} <span class="count" dir="ltr">${count}</span></a></li>`;
  };
  const entries = [
    entry(null, text.allKinds, input.total),
    ...input.kinds.map(([kind, count]) =>
      entry(kind, kindLabel(kind, input.locale, input.brand), count),
    ),
  ];
  return `<nav class="${input.style}" aria-label="${escapeHtml(text.kinds)}"><ul>${entries.join("")}</ul></nav>`;
}
