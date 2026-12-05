---
"@stackra/ai": patch
---

`AssistantServer.upload` caps each person's uploads at `ASSISTANT_SERVER_LIMITS.uploadsPerMinute` (20) in the process
when no `RateLimitStore` is bound, so files never pile up unbounded (review L6 of the joined branches); with a store
bound, uploads take from the message buckets as before.
