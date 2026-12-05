---
"@stackra/ui": minor
---

`VoiceInput` takes `status`, the whole drawn state for a controlled input, so a page can draw `denied`, `error`,
`requesting` or `processing` as well as listening, on web and native; it wins over `isListening` and never starts the
recorder (STA-3211).
