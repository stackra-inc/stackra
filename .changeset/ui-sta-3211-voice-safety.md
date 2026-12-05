---
"@stackra/ui": patch
---

`VoiceInput` closes the microphone when it is taken under control while asking or listening, reads its callbacks from
the latest render when a grant or a recording settles later, and, uncontrolled, tells `onListeningChange` when a press
asks for the microphone and when listening ends, including on cancel while asking and on unmount (STA-3211).
