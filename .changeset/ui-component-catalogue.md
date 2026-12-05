---
"@stackra/ui": minor
---

`@stackra/ui` ships its component catalogue, so an agent reads it offline from `node_modules` (STA-3297).
`assets/data/catalogue/index.json` lists every component (export name, title, description, category, platforms, parts,
keywords and the import line per platform), and `assets/data/catalogue/components/<slug>.json` holds one component's
related components, tokens, guidance, HeroUI links and its API per platform: each prop's type, default, required flag,
description, the HeroUI prop it replaces and any deprecation. The catalogue now covers every exported component (it
lacked ApprovalCard, Stat, KpiGroup, TamoMark, Label, Description, FieldError, Field, SkeletonGroup, SlotIcon, FileName,
PdfPreview, the native Glass, ChartCrosshair, RouterProvider and ThemeStatusBar, and read Text, TamoPanel, the shortcut
parts, ColumnEditor, SavedViews and the native ToggleButtonGroup under no entry). The web RichTextEditor's import line is
`@stackra/ui/rich-text`; SidePanel and Reveal are listed on both platforms; and the defaults the prop descriptions
state in words are structured defaults too. Bar and range-bar charts' `orientation` now documents `@default vertical`.
