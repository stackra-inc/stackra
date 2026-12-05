---
"@stackra/integrations": minor
"@stackra/ai-voice": minor
---

Speech judges the verified person (final check F-M1, F-L1, F-L2 and F-L3 of STA-3329). `SpeechService` takes
`RequestContext` and judges the subject of the running call (`actor.onBehalfOf ?? actor`): the child an agent acts for
is the one identity is asked about, and an agent with no person behind it, or a stream outside every call, is an
unknown age. `SpeechPolicySource#minorStatus` is only ever asked about a user, and `VoiceUsage.actor` only bills.
`DeviceOnlySpeechPolicyDriver` is the package's safe default (everyone an unknown age, so speech stays on the device),
and `checkSpeechPolicy` in `./testing` is the conformance check for a host's policy. `testSpeechGrant` refuses outside
a test runner unless the bake-off is started with `STACKRA_SPEECH_BAKEOFF=1`. Speech takes only 16-bit PCM at 16 kHz
mono or G.711 at 8 kHz mono; stereo and other rates are refused. Compatibility: pass `RequestContext` to
`SpeechService`, run speech inside the action pipeline, and send audio in an allowed format.
