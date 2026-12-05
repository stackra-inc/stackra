---
"@stackra/ui": patch
---

`PromptInput`'s visible Stop word stays part of the button's accessible name: when a caller's `stopLabel` does not
hold the word, the label is shown instead, on web and native (STA-3212, WCAG 2.2 SC 2.5.3).
