---
"@stackra/ai": minor
---

The assistant server reads the host's speech policy (ADR 0538, amendment of 2026-12-05 for the joined branches).
`createAssistantServer` takes `speechPolicy`, the `SpeechPolicySource` binding `SpeechService` reads, and the new
`AssistantServer.publicConfig(caller)` answers a verified caller's public configuration with the dictation rules decided
for that person: a minor's client gets dictation on the device only and no cloud option. `speechMinorOf` (exported from
`./server`) judges the same person by the same rule as the speech service's facts. Without a policy every person is an
unknown age, and `privacy.minors` decides.
