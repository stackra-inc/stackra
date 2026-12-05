---
"@stackra/ai": minor
---

The assistant server after its review (ADR 0538, amendment of 2026-12-05). Decision bindings live in the new shared
`DecisionStore` port (`MemoryDecisionStoreDriver` for one process), with an atomic single-use `claim`; a reconnect
re-issues the decision of each run still parked (the new `RunStore.parked`), so a restart, an eviction or a second
instance never strands a waiting run. On SSE, refusals known at open are HTTP statuses (410 for `replay_gone`) and a
later one is a data refusal the client treats like a socket close code. Only the asker may `change`. The server checks
the thread's scope against the caller's, re-checks the caller through `revalidate`, resolves configuration per caller
with `configFor`, claims a thread busy before a press, bounds its in-process state, accepts a same-origin cookie SSE
stream without `Origin`, rate limits new threads, supports ticket key rotation (`kid`), never lets a ticket connection
widen its thread, checks tool arguments and error texts, shows tool outputs with record handles, and says every part
it drops. `AssistantServer.forget` and the data-rights driver clear a thread's decision bindings.
