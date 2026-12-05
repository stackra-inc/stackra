---
"@stackra/ui": minor
---

`ApprovalCard` ships on native (STA-3297): `import { ApprovalCard } from "@stackra/ui/native"` takes the same props
as the web card (`title`, `fields`, `risk`, `status`, `onApprove`, `onDeny`, `isLoading`, `reason`), with Approve and
Deny as two half-width buttons for a thumb and an announced status line once the call is answered or expired.
