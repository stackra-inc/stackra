---
"@stackra/ui": minor
---

`ApprovalCard` ships on native (STA-3326, reusing STA-2929 and the phone card of STA-3297):
`import { ApprovalCard } from "@stackra/ui/native"` takes the same props as the web card, on the phase 2 contract
(ADR 0538 decisions 23, 24 and 44): `title`, `fields`, `lines` (what will happen), `risk`, `status`, `onApprove`,
`onChange` (a note of at most 2,000 characters, sent trimmed), `onDeny`, `isPending`, `reason`, `expiresAt` and
`undoable`. The buttons fill a thumb row; past `expiresAt` the card shows the expired state with no button, and a
change of state is announced on iOS and Android alike.
