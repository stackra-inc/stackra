---
"@stackra/ai": patch
---

With no `speechPolicy` bound, `AssistantServer.publicConfig` keeps every client's dictation on the device, whatever
`privacy.minors` says (review L4 of the joined branches): no client is offered a cloud option the speech service would
refuse.
