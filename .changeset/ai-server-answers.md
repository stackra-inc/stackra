---
"@stackra/ai": minor
---

The assistant server's answer checks (ADR 0538 decisions 22 and 28). `resolveBlocks` fills each `{ ref: { call, path } }`
in an answer document from the run's tool outputs, so values come from tools only, and turns a record's public id into
the thread's handle (`r1`); `AssistantServer.record` maps a handle back for the thread's owner only. `blocksStep`
checks the run's one `data-blocks` part through the bound `AnswerValidator` with the allowed keys and the per-answer
limit, and fails closed: with no validator bound, or on any problem, the document is replaced by a `blocks_refused`
run event carrying only codes. `outputCheckStep` hides record ids the run did not read for the person and the market
pack's special words, holding a text part until its end so a split id is still found, and drops hidden reasoning.
