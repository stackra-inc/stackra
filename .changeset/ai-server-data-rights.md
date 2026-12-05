---
"@stackra/ai": minor
---

The assistant's audit trail and data rights (ADR 0538 decision 28). The new `AuditSink` port takes the server's
decision presses (accepted or refused), each write that ran after an approval, and each hand-off, as ids, codes and
counts only, for the kinds `audit.events` lists. The new `DataRightsHook` port gives the host's privacy flow the
assistant's half of a person's rights: `AssistantDataRights` (`@stackra/ai/server`) exports their threads with every
turn and erases their conversations, the runs that acted for them and each envelope log, auditing both.
`ConversationStore` gains `ofPrincipal(principalId)`, in both drivers, for the export.
