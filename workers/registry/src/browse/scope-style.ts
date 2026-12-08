/**
 * Stackra file contract:
 * Purpose: `scopeStyle`: the inline CSS custom properties that carry a namespace's configured colours
 *          (`--scope-accent`, `--scope-ink`, `--scope-paper`) to its card, header panel, tabs and "use" links.
 * Boundary: pure. Every colour was checked by `scopeBrandOf` (#hex or oklch() only), so the value cannot close the
 *           attribute or add a declaration; callers still escape it.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3774.
 */
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * The `style` attribute value with a namespace's colours, or "" when it configures none.
 *
 * @example
 * scopeStyle(tanel); // "--scope-accent: #FF5F1F; --scope-ink: #0A0A0A; --scope-paper: #FFFFFF"
 */
export const scopeStyle = (brand: ScopeBrand): string =>
  [
    brand.accent === null ? "" : `--scope-accent: ${brand.accent}`,
    brand.ink === null ? "" : `--scope-ink: ${brand.ink}`,
    brand.paper === null ? "" : `--scope-paper: ${brand.paper}`,
  ]
    .filter((part) => part !== "")
    .join("; ");
