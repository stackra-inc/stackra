---
"@stackra/ai": minor
---

The assistant server reads a `send`'s attachments from the store (review M1, M2 and L7 of the joined branches).
`FileStore` gains `describe(key, { scope, owner })`, the name, checked media type and size a file was kept with, for its
owner only (the memory driver implements it; a host's driver must too). The server counts `maxFiles` and `maxImages`,
re-checks each kind against the effective rules and writes the model's attachments line from the stored values, never
the client's reference, and refuses a key named twice. The check now runs before the busy check, so two sends racing
on one thread can never both run.
