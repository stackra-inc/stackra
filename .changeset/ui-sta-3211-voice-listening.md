---
"@stackra/ui": minor
---

`VoiceInput` takes `isListening` and `onListeningChange` to control its listening state, and `heard` to show the words
heard so far, on web and native. While `isListening` is set the recorder is never started, so a page, a review or a
test draws the listening state without a microphone (STA-3211).
