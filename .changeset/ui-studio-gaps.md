---
"@stackra/ui": patch
---

Three gaps the Studio pass found are closed (STA-3434). `StackedMeter` takes a `totalLabel(used, max)` prop for the
caller's own "used of whole" words, and each amount in that line is now wrapped in Unicode directional isolates, so a
currency amount such as "US$ 250.00" keeps its order on an Arabic page; before, the bidi algorithm reordered it into
"US$ 250.00 US$ of 101.80". Without the prop the `ui` catalogue's `stacked_meter.total` answers in the active locale,
as before. The web `ScrollArea` takes a `ref` (the scrolling element) and an `onScroll` handler, so a live view such as
a log that follows its newest line can read and set its scroll position. `WidgetFrame` takes a `headingLevel`
(3 by default), so a dashboard directly under a page's `h1` can draw its panel titles as `h2` and skip no level; the
look does not change, and native, which has no heading levels, still marks the title a header. A test that read the
meter's total as plain "50 of 100" now finds each amount between U+2068 and U+2069.
