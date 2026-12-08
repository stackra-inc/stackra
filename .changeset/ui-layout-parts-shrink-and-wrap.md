---
"@stackra/ui": minor
---

The layout parts default to phone-safe sizing (STA-3690). On the web, the children of `Stack`, `Cluster` and `Grid`
may now shrink below their content (`min-width: 0`), and a `Stack` block placed at the start, centre or end (not
stretched) is capped at the column's width, so a long chat line or a cost footer wraps inside its part instead of
overflowing it at 360 to 390 px. A stretched block is already the column's width and gets no cap, so a component's
own narrower width (a `RangeCalendar`) is kept. `Cluster` still wraps by
default. Two opt-outs: `isSingleLine` keeps a `Cluster` on one line (web and native), and `isContentSized` lets the
children keep their content's minimum width (web only; native layout already shrinks).
These defaults have no specificity, so a child's own width class still wins: a `max-w-md` card in a `Stack` keeps
its width, and a `min-w-48` field in a `Cluster` keeps its minimum.
