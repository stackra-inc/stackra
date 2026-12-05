---
"@stackra/integrations": minor
"@stackra/ai-voice": minor
---

Speech facts are server-only (re-review R-M1, R-L2, R-L5 and R-L7 of STA-3329). `SpeechService` takes a
`SpeechPolicySource` port (identity's minor answer for the verified `VoiceUsage.actor`, the minors mode, the residency
region and the retention rule) and builds the session's facts itself; `SpeechSession` no longer carries facts, and
`SpeechFacts` is a branded type only the service makes. A session with no residency region is refused, every driver
must declare the region (`servedRegion`), a declared format outside speech's (`checkSpeechFormat`) is refused, and
`connection()` is private. Each request a driver gets carries a minted grant, and the kit's drivers refuse one without
it (`assertSpeechGrant`); tests and the bake-off mint one with `testSpeechGrant` from `./testing`. Compatibility: bind
`SpeechPolicySource`, pass the actor in `VoiceUsage`, drop `facts` from sessions, and stop calling `connection()`.
