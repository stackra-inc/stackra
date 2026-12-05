---
"@stackra/ai": patch
---

`createWebSpeechDictation` gives no adapter unless the browser's recogniser defines `processLocally` on its prototype;
the read-back after assignment, which an expando property would always pass, is gone (re-review R-L4 of STA-3328).
