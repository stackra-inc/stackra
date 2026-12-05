---
"@stackra/ai-voice": minor
---

Cloud speech drivers for the `Speech` port of `@stackra/integrations` (STA-3329, ADR 0538 decisions 26 and 27):
`ElevenLabsSpeechConnection` (Scribe and Flash, always in zero-retention mode, on the EU residency host for an EU
connection) and `WorkersAiSpeechConnection` (Whisper; synthesis refused), each with its `Integration`, both with
`retainsAudio: false`, no audio kept or logged, and metered through `SpeechService`. `withVoiceTerms` binds the
server's facts: a minor never reaches a cloud provider, a zero-retention call never reaches a provider without it, and
a call stays in its region. `VOICE_PROVIDER_TERMS` records each provider's terms as data to confirm and edit.
