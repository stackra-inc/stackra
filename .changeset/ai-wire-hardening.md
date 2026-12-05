---
"@stackra/ai": minor
---

The assistant wire contract, hardened after review (ADR 0538 amendment of 2026-12-05). The server's new `ready { threadId }`
message names the thread a `hello` opened, so a new thread resumes by id after a drop. `refused` carries `ref`, the
message it answers, and `write_failed` reports a write that never reached the server. `hello` takes a short-lived
`ticket`, so a token never sits in the socket URL. Inbound chunks are checked where a person sees them: links must be
`https:` or relative, text and error lengths are bounded, an answer accepts only `answer.<name>` blocks, at most 8 deep,
with catalogue props. Old `data-tamo-*` parts are read for one minor (`readTamoPart`). `AnswerValidator` is the port the
server checks each answer through; `checkAnswer` refuses every answer when none is bound.
