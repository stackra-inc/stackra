---
"@stackra/ai": minor
---

Only the assistant server writes its own prompt lines (review L2 of the joined branches). A line the person types that
starts like the page or attachments line is escaped before it reaches the model (`neutralTurnText`, exported from
`./server`) and shown back as typed in the history (`withoutTurnLines`). New `AssistantServer.fileUrl(caller, key)`
mints a short-lived link to a `store:` file for its owner in their scope only, so a host's `openFile` and tools open
links exactly as the send check judges them.
