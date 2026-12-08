/**
 * Stackra file contract:
 * Purpose: `kindLabel`: an item kind's plural label in a locale: the namespace's own label first, then BROWSE_KINDS,
 *          then the kind itself.
 * Boundary: pure.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-3774.
 */
import { BROWSE_KINDS } from "#src/constants/browse-kinds.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * A kind's label in a locale.
 *
 * @example
 * kindLabel("mcp", "en"); // "MCP servers"
 * kindLabel("agent", "en", tanel); // "Teammates", when Tanel's display configuration says so
 */
export function kindLabel(kind: string, locale: BrowseLocale, brand?: ScopeBrand): string {
  const own = brand?.kinds[kind]?.label;
  if (own) return own[locale];
  const known = BROWSE_KINDS.find(([name]) => name === kind);
  return known === undefined ? kind : known[1][locale];
}
