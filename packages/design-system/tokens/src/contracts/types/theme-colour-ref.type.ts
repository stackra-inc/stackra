/**
 * Stackra file contract:
 * Purpose: `ThemeColourRef`, how a surface-ladder or feedback-family token names its colour: another painted colour by
 *          name (a colour role, a palette entry, a `layout.regions` name or a colour HeroUI derives, such as
 *          `success-soft`), or a `color-mix` of two of them.
 * Boundary: types only; `defineTheme` checks the names are kebab-case and the shares 0 to 100, the renderers write it as
 *           `var(--<name>)` or `color-mix(in oklab, …)`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the surface ladder and the feedback family).
 */
import type { DerivedColour } from "#contracts/types/derived-colour.type";

/** A painted colour by name, or a mix of two painted colours. */
export type ThemeColourRef = string | DerivedColour;
