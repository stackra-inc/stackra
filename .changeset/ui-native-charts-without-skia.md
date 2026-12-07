---
"@stackra/ui": patch
---

Native charts render in an app without the optional `@shopify/react-native-skia` and `victory-native` peers
(STA-3589). Before, `<Sparkline>` and a `<Stat sparkline={…}>` threw `TypeError: Cannot convert null value to object`:
`useChartPaint` and the sparkline destructured `Skia.Color(…)`, which the missing-peer stand-in answers with `null`.
Colours are now read by `colorChannelsOf` (Skia's parser when it is installed, a CSS parser for hex, `rgb()` and
`oklch()` when it is not), the press state by `useChartPress` (a still one without victory-native), the radar and
radial charts build their Skia paths only when Skia is installed, and `ChartExport` offers no image share without
it. Without the peers a chart draws no plot but keeps its accessible name and spoken value; the view-drawn charts
(heatmap, funnel, waffle and the like) draw as before.
