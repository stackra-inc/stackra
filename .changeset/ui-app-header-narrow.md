---
"@stackra/ui": patch
"@stackra/experience": patch
---

`AppHeader` keeps its search and its account on a narrow bar. At 375 px a node title (breadcrumbs, a logo) was `shrink-0`
and took the row, so the search field fell to 0 px and the account button was pushed past the edge of the bar. The title
now gives way first: a string title truncates, and a node title shrinks only to its own minimum content and is never
clipped, so a logo keeps its width and a focus ring is never cut. The search slot asks for a 6rem basis and grows into
spare room (`basis-24`, `grow`) while it holds a search, giving way after the title but 20 times as readily as the start
slot's button (`shrink-20`), and stays the `flex-1` gap when it is empty, `false` included. The end slot still never
shrinks. At 375 px with breadcrumbs, a search and two actions the bar no longer overflows, the account control stays on
the bar and the search keeps a usable width. The start button is never narrower than before: with three actions on a
320 px bar it can still be as narrow as 2 px, as it already could. Breadcrumbs as a title wrap onto more lines on a narrow
bar, so the bar can grow taller, until `Breadcrumbs` gets a collapse mode (a follow-up); a bar whose fixed parts alone are
wider than the bar still overflows. `SiteHeader` keeps its brand on one line (`whitespace-nowrap`), and a plain string
brand stays semibold, as the string title it was drawn as before; a node brand keeps its own weight. The native
`AppHeader` is not changed.
