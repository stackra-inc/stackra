---
"@stackra/ui": patch
---

A data table that keeps its state in the address now follows Back to the entry before its last change. The table's own writes do not announce, so React's snapshot of the address stayed one write behind, and a Back to exactly that entry looked like no change: the table stayed on the later page, sort or filter. It now renders once more after each write, so the snapshot is current (STA-3146).
