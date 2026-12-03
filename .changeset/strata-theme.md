---
"@stackra/tokens": minor
---

Stackra's Strata look is a theme you can opt into (ADR 0537, STA-3196). `STRATA_THEME` holds its values at source: ink on a
warm light page and true black in dark, champagne as the one warm signal and the focus colour, the dense type scale with its
Arabic twins, square 4 px chips and badges, 28, 32 and 40 px controls, a 0.45 disabled opacity, `ease-out` motion of 120 to
160 ms with critically damped springs, flat materials and the region tokens of the line look. It sets `layout.look: "line"`;
the component rules of that look come from the renderer in later releases and are empty today. `label-foreground` and the four
`action` roles are palette entries, so no colour role is added. `STRATA_CONTRAST_PAIRS` lists every text and ground pair the
theme holds, over the five grounds in light and dark, and `STRATA_NATIVE_THEME` is the same colours, corners and motion on
the stackra theme's native type sizes and control heights. All three are exported from `@stackra/tokens`.

The package ships `themes/strata/web.css` and `themes/strata/native.css`; import the web file in place of
`themes/stackra/web.css` to use the look. This is opt-in: the `stackra` theme, its stylesheets and every existing export keep
their values and their meaning.
