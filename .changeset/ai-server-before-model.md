---
"@stackra/ai": minor
---

The assistant server's checks before the model call (ADR 0538 decision 28). `planTurn` routes the request through
`routeIntent`: a fixed answer from `persona.fixedAnswers` is sent as written, with its sources and no model call; a
`persona.topics.refuse` topic, or one outside `topics.allowed`, is refused with a `topic_refused` run event; a
`topics.handoff` topic goes to the new `HandoffTarget` port with ids only. Before each turn the page context of the
last `hello` is re-checked with `resolvePageContext` (ids the caller may not read are dropped, a denied route sends
nothing) and goes to the model as one page line, which the history takes off again. Each answer ends with a
`data-scope` line from what the run recorded: what it read, what it wrote after an approval, and what it did not do.
The history sent to the client keeps the last `memory.threads.historyTurns` turns.
