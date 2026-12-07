---
"@stackra/ui": patch
---

`VoiceInput` (web and native) takes `stopLabel`, `statusLabels` and `cancelHintLabel`, which win over the
`ui::voice_input.*` catalogue (STA-3591). Before, an app without a Stackra i18n provider could pass only the idle
button name: "Stop recording" and every status word, which is also what a screen reader announces, stayed English.
`statusLabels` holds the words by state (`listening` is the recording announcement) and `cancelled`; a state left
out keeps the catalogue's word. All seven catalogues, Arabic included, hold every voice-input word, now checked by a
test.
