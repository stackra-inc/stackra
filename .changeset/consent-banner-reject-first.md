---
"@stackra/consent": patch
---

`ConsentBanner` now puts "Reject all" first, as the privacy-preserving choice, and "Accept all" second with the same weight; "Manage" follows (STA-3799). Until a choice is made, nothing optional runs and the category switches stay off, so leaving the banner alone keeps the privacy-preserving default. It is drawn with `@stackra/ui`, so it follows light, dark and right-to-left, and its words are in all seven languages.
