---
"@stackra/outbox": patch
"@stackra/gen": patch
---

On Cloudflare Workers, events now carry the verified producer of STA-1792, as on the engine target. `relayOutbox` takes
the deployment identity as a second argument and connects the relay with it, so every envelope names its producer and
the relay dead-letters an event its service does not publish. `consumeEventBatch` takes the queue's owning service as
a third argument and hands each envelope to `InboxService.receiveFromTopic`, so a listener's `ctx.producer` is that
service when the publishing relay's stamp agrees (before, it used `receive` and listeners never saw a producer). The
event message schema keeps the envelope's `producer` stamp, which it used to strip. Gen's Workers entry writes both:
`relayOutbox(container, { service, publishes })` with the member and its integration wire names, and
`(batch, container) => consumeEventBatch(batch, container, "<owner>")` for each consumed event queue, with the
service whose topic it is (`workerEventOwnersOf`). Both arguments are optional, so a hand-written entry keeps working;
run `stackra gen` to rewrite a generated one.
