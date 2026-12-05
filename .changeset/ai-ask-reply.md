---
"@stackra/ai": minor
---

`@stackra/ai/contracts` exports `AskReply`, the person's reply to a question the assistant asked (`askId` with picked
`values`, typed `text` or `skip`), the first neutral name of the assistant kit (ADR 0538 decisions 18 and 35).
`TamoAnswerPart` and `TamoPartKind.Answer` are deprecated: the word "answer" now names only the L2 document kind, and
both stay unchanged for one minor beside the client's read adapter for the old `data-tamo-*` parts.
