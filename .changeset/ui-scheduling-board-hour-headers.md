---
"@stackra/ui": patch
---

`SchedulingBoard` (STA-3866, owner ruling "clip labels"): the slot row has one column header per hour, spanning its slots with `aria-colspan`, and the hour's label is truncated to that cell, so no label lies over a neighbour or under the pinned corner. Under 2.5 rem a booking shows only its tone and edge, and its accessible name keeps its words. A parent's item and a parent's closure, on web and native, are drawn with a dotted edge instead of faded, so their words keep 4.5:1.
