---
"@stackra/tokens": patch
---

A checked Checkbox gets its fill wherever a mixed one does (STA-3768). HeroUI paints a mixed checkbox on the control
itself, but a checked one only through `.checkbox__control::before`, which one compiled rule raises:
`:is(.checkbox[aria-checked=true] .checkbox__control, .checkbox[data-selected=true] .checkbox__control):before`. Where
a stylesheet step lost that rule, a checked box drew empty while a mixed one was filled. The `stackra` and `strata`
themes' `web.css` now write the checked fill, and an invalid checked box's `danger` fill after it, in plain selectors
in `@layer components`. They repeat HeroUI's selectors at the same weight, so nothing changes where HeroUI's own rule
already applies.
