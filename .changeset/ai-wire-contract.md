---
"@stackra/ai": minor
---

The assistant kit's wire contract in `@stackra/ai/contracts` (ADR 0538 decisions 10 to 12, 22 and 23): the pinned list
of AI SDK 7 UI message part types the kit accepts (`AssistantPartType`, with `ASSISTANT_CHUNK_FAMILIES` and
`assistantPartTypeOf`), and zod schemas for every envelope message. The client sends `hello` (resume with `after`),
`send`, `decide` (approve, change or reject), `reply` (an `AskReply`), `stop` and `ping`; the server sends `chunk` and
`state`, each with a `seq` that rises across the whole thread, plus `refused` (with close codes for the refusals that
end the connection) and `pong`. The four kit data parts have their own schemas: `data-blocks` (one answer document,
`{ v: 1, catalogue: "1.0", blocks }`), `data-ask`, `data-scope` and `data-run-event`; any other `data-*` chunk is refused.
