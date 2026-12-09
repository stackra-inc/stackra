---
"@stackra/ui": patch
---

Every `@deprecated` tag now says when it was deprecated, what to use instead and the release that removes it
(STA-3928, ADR 0131 amendment 2026-12-09): the old drawer `size` props and enums (`DrawerSize`, `RouteDrawerSize`,
`RouteDrawerLayer.size`) were deprecated in 0.37.0 and are removed in 0.38.0, as is the `useHaptics` alias of
`useHaptic()`. No behaviour changes.
