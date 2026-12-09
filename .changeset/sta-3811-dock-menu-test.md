---
"@stackra/ui": none
---

Tests only, no release: the bottom dock's tab menu test reads the selected tab with the hidden tabs included. While a tab's menu is open, React Aria hides the rest of the page from assistive technology, so the plain query found no tab at all (STA-3811).
