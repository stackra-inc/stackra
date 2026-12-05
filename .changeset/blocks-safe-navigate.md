---
"@stackra/blocks": minor
---

`answer.actions` never hands an unsafe model-chosen `navigate` target to the host: only a path on the app's own origin
or an `https:` URL on the new `AssistantHost.allowedOrigins` opens, and an external link shows "opens <host>" beside
its label; `javascript:`, `data:`, `//host`, `/\host` and any other target draw no button. `AnswerSuggestions` draws
no control when there is no `prompt` verb. `AssistantHost.runAction` now documents that the host must apply the
action's own approval floor.
