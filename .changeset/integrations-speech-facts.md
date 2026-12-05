---
"@stackra/integrations": minor
"@stackra/ai-voice": minor
---

The minors decision is enforced inside `SpeechService`, the one metered speech path (review H2 of STA-3329, ADR 0538
decisions 26 and 27). `SpeechSession` now requires `facts` (`minor`, `region`, `zeroRetention`), built on the server
with `speechFactsOf` from identity's answer and the minors mode (the shared `treatedAsMinor` rule). A minor's session
is refused with `CloudSpeechRefusedError` before any provider is resolved, so nothing is sent or metered; a region
keeps only providers that declare it through the new optional `Speech.servedRegion`. Compatibility: every caller that
builds a `SpeechSession` must now pass `facts`.

In `@stackra/ai-voice`, `withVoiceTerms` and its terms record are gone (the service enforces the facts). ElevenLabs is EU
only (its Integration's base URL, and so its egress allowlist, is the EU residency host); `check` and synthesis go
through the managed client, Workers AI wholly so (its token field is now `apiKey`); and a clip is capped at
`VOICE_CLIP_LIMITS` (two minutes) instead of buffering without bound.
