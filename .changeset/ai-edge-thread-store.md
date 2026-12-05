---
"@stackra/ai": minor
---

The `@stackra/ai/edge` entry (ADR 0538 decision 14): `createDurableObjectThreadStore(storage, window)` keeps each
thread's envelope log in a Cloudflare Durable Object's storage, typed structurally so the entry needs no Workers types.
The head and each message are written together, the last `window` messages (2,000 by default) survive a restart of
the object, a resume replays only what is newer, a resume from before the window is gone (4410, the client reloads the
history), and `forget` drops the thread. A Node host keeps `MemoryThreadStoreDriver`, whose window lives in the
process while the conversation in the ADR 0100 tables stays the durable truth.
