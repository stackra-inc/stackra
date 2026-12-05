---
"@stackra/ai": minor
---

The assistant server, the new `@stackra/ai/server` entry (ADR 0538 decision 28), built on `AgentRuntime` with no second
turn loop. `createAssistantServer` accepts a socket or an SSE stream, signs the person in with the session cookie from
an allowed origin or a single-use ticket (60 seconds, one person and one thread, minted by the host's own endpoint
through `mintTicket`), opens or resumes the thread, answers `ready`, `history` and the replay after `seq`, and encodes
each run's UI message chunks into the thread's envelope: stored, then broadcast, with one `seq` per thread across runs,
and a closing `state`. Writes are rate limited through `@stackra/actions`' `RateLimitStore` and size capped; `stop`
aborts the answer; one run at a time per thread. `OfferedToolDispatcher` offers only the tools `tools.allow` names. The
new `ThreadStore` port (`./contracts`) keeps each thread's envelope log; `MemoryThreadStoreDriver` is its in-process
driver.
