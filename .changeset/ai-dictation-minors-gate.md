---
"@stackra/ai": minor
"@stackra/ui": minor
"@stackra/blocks": minor
---

On-device dictation with the minors gate (STA-3328, ADR 0538 decisions 25 to 27).

- `@stackra/ai`: `voiceRulesFor(config, person)` and `publicConfigFor(config, person)` decide on the server that a
  known minor, everyone in the strict minors mode, and everyone where the product is device-only get dictation on the
  device only and no cloud speech; send `publicConfigFor(...)`, never `config.public`, to a client. In `./client`,
  `pickDictation` loads the first adapter the server's rules allow (never a cloud one for a minor; none hides the
  microphone), `createWebSpeechDictation` runs Web Speech only with `processLocally` (never the browser's cloud), and
  `createDeviceSpeechDictation` drives the app's iOS or Android recogniser with `requiresOnDeviceRecognition`.
  `AssistantProvider`'s `dictation` now takes one adapter or several.
- `@stackra/ui`: `VoiceInput` gains a transcript mode: pass `transcriber` (a `DictationPort` fits) and
  `onTranscript`, and it listens for words, never audio, shows the words heard and hands over each final phrase.
- `@stackra/blocks`: both composers offer the microphone only when `useDictation` loads an adapter, and put the words
  in the box for the person to read before sending.
