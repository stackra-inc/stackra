/**
 * Stackra file contract:
 * Purpose: `licenceTierOf`: the licence badge of an item's card (STA-3826): `pro` for an item of a `licensed` scope
 *          (Stackra Pro), `proprietary` for an item whose scope's licence rule is `commercial` (such as `@tanel`) or
 *          whose package.json licence is not open source (`UNLICENSED`, `SEE LICENSE IN …`, or none), else `open`.
 * Boundary: pure. It reads the item's access, its package.json `license` and its namespace's licence rule (data),
 *           never a scope name. When in doubt it answers `proprietary`: an item can be shown as open source only when
 *           both its namespace and its own licence say so.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 10); STA-3774 (migration 0020: the `commercial` rule); STA-3826.
 */
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { LicenceTier } from "#src/interfaces/licence-tier.type";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/** package.json `license` values that say "not open source". */
const CLOSED = /^(unlicensed|see licen[cs]e in\b|proprietary|commercial)/i;

/**
 * The licence badge of one item.
 *
 * @example
 * licenceTierOf(coreItem, stackra); // "open" (MIT, open-source scope)
 * licenceTierOf(syncItem, stackraPro); // "pro"
 */
export function licenceTierOf(item: CatalogueItem, brand?: ScopeBrand): LicenceTier {
  if (item.access === "licensed") return "pro";
  if (brand?.licence === "commercial") return "proprietary";
  const licence = item.licence?.trim() ?? "";
  return licence === "" || CLOSED.test(licence) ? "proprietary" : "open";
}
