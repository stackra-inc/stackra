---
"@stackra/ai-gateways": minor
---

The gateways read minors from the same source as speech (review L3 of the joined branches). `termsFactsOf` takes the
host's `policy`, the `SpeechPolicySource` binding `SpeechService` and the assistant server read: its minors mode and
identity answers decide, and the configuration's `minors` and `isMinor` are only the fallback without one.
Compatibility: `termsFactsOf` is now async, `isMinor` is optional, and `createTermsAgentModels` accepts `facts` that
return a promise.
