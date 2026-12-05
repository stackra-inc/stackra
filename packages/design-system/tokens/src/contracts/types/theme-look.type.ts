/**
 * Stackra file contract:
 * Purpose: `ThemeLook`, the value of `layout.look` in the token schema of the Stackra Design System (see `ThemeLayout`):
 *          how a theme draws its components on the web, with HeroUI's fills or with Strata's hairlines.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (the line look, decision 5); ADR 0501 (tokens v2); ADR 0302 (Stackra Design System).
 */
/**
 * How a theme draws its components on the web: `filled` is HeroUI's fills (every theme before Strata, and the default),
 * `line` is Strata's hairlines (ADR 0537 decision 5). The look adds component rules to the web stylesheet and nothing
 * else: it writes no custom property, so a component reads the same variables under either, and native ignores it.
 */
export type ThemeLook = "filled" | "line";
