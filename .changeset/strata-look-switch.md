---
"@stackra/tokens": minor
---

A theme can ask for the line look (ADR 0537, STA-3194). `ThemeLayout.look` is `"filled"` or `"line"` and optional: a
theme that leaves it out, as every theme does today, is filled, and `defineTheme` refuses any other value with
`layout.look is not filled or line`. `parseThemeJson` and `deriveTheme` carry it through unchanged. The web stylesheet of
a filled theme holds no line rule and the look writes no custom property; no theme sets `"line"` yet. The `ThemeLook` type
is exported from `@stackra/tokens/contracts`.

A theme with the line look gains one rule: under `@media (pointer: coarse)`, buttons, icon buttons and fields are at least
44 px high (and an icon button 44 px wide), inside the `components` layer. A filled theme gets no such rule, so the
committed `themes/stackra/web.css` and `themes/stackra/native.css` are byte for byte those of 0.33.1, and no existing app
changes.

`.button--core` reads the `action`, `action-hover`, `action-pressed` and `action-foreground` palette roles first, before the
core and the accent, for a theme whose palette defines all four; `defineTheme` refuses a palette that defines only some of
them. A theme without them, the stackra theme included, writes the rule it always wrote. Only the theme that renders the
stylesheet decides: app CSS or a scoped preset that sets `--action` over a stylesheet written without the roles is ignored
by that rule.
