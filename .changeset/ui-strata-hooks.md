---
"@stackra/ui": minor
---

Web components carry new data attributes a theme can select (ADR 0537, STA-3193). They are new public styling hooks;
no class, style, prop or existing attribute changes, and no style in this release reads them:

- `Table`: every body cell of a column not in `fixedColumns` has `data-type`, the column's value kind (`text`,
  `number`, `choice`, `date` or `boolean`; `text` when the column sets none or an unknown one).
- `Tabs`: the root always has `data-variant` (`primary` when no variant is given, `secondary` or `steps`), so `steps`
  is told apart from the `secondary` look it is drawn on. A caller's own `data-variant` is written over.
- `Stat`: the label has `data-stat-part="label"` and keeps HeroUI's own `data-slot="typography"`; the figure has
  `data-slot="stat-value"`.
- `KpiGroup`: the card root has `data-kpi-group` and keeps HeroUI's `card` slot; the row of tiles has
  `data-slot="kpi-group"`.
- `Sidebar`: a group's heading has `data-slot="sidebar-group-label"`, the bar that marks the current entry
  `data-slot="sidebar-menu-marker"` and an entry's icon wrapper `data-slot="sidebar-menu-icon"`.
- `Avatar`: a square avatar has `data-shape="square"`; a caller's own `data-shape` is kept.
- `Badge`: a badge with no visible content (none, a boolean or an empty string) has `data-dot`; `0` is not a dot.
