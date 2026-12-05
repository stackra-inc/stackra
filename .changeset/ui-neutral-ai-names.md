---
"@stackra/ui": minor
"@stackra/blocks": minor
---

Neutral names for the assistant parts (ADR 0538 decisions 3 and 35): every `Tamo*` export of `@stackra/ui` gets an
`Ai*` or `Assistant*` name bound to the same code (`AiAskBox`, `AiButton`, `AiCollectionTools`, `AiDraftReview`,
`AiGhostText`, `AiLauncher`, `AssistantMark`, `AiMarker`, `AiMenu`, `AiPanel`, `AiStatusLine`, `AiSlotContext`,
`useAiSlot`, `useAiTask`, `AiReviewContext`, `AiActionKind`, `AiStatus` and their props and contract types). The
`Tamo*` names stay for one minor, marked `@deprecated`. `ApprovalCard` speaks in its own neutral words in all seven
languages (its default title is now "Approval needed", with no product name); it reads the new `ui.approval_card.*`
keys, so a product's overrides of the `ui.tamo.approval_*`, `approve`, `deny`, `approved`, `denied`, `expired` and
`risk` words no longer reach it and move to those keys. The assistant widget draws
`AssistantMark`.
