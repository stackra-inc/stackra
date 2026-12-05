---
"@stackra/ui": minor
---

`PeriodPicker` (its list of periods), `ChartExport` (its format menu) and `TamoMenu` (and its `AiMenu` alias) take
`isOpen`, `defaultOpen` and `onOpenChange`, the open state every overlay shares, on web and native, so a page can draw
them open for a picture or a review (STA-3202).
