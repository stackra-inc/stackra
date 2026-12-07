---
"@stackra/ui": patch
---

Charts take the caller's own words for the phrases they write themselves (STA-3457). `FunnelChart` takes a
`conversionLabel(share)` prop for the line under each step, given the share already formatted as a percent in the
locale; `HeatmapChart` and `CalendarHeatmap` take `lessLabel` and `moreLabel` for the two ends of the scale under the
grid. Web and native both read them. Without them, the `ui` catalogue's `funnel_chart.conversion`, `chart.less` and
`chart.more` answer in the active locale, as before; those words exist in all seven locales, so an app that loads the
`ui` catalogue into its `I18nProvider` already gets "من المرحلة السابقة", "أقل" and "أكثر" on Arabic pages. An app that
does not load it now has a prop for each phrase instead of English it cannot replace.
