---
"@stackra/contracts": minor
"@stackra/ai": minor
"@stackra/blocks": minor
---

The minors gate honours `unknownAgeIsMinor` in every mode (review H1 of STA-3328, ADR 0538 decision 27). The new
`treatedAsMinor(known, minors)` in `@stackra/contracts` is the one rule: a known minor, everyone in strict mode, and an
unknown age whenever `unknownAgeIsMinor` is set (the default). `voiceRulesFor` uses it, so with the defaults a person of
unknown age gets dictation on the device only and no cloud speech. When such a person's device has no on-device engine,
`useDictation` returns `refusal: "device_only"` and both composers say why (seven languages); it never falls back to
the cloud.
