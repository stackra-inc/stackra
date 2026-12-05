---
"@stackra/ui": patch
---

The native `ApprovalCard` announces a change of state once, through `announce`, and its status line no longer carries
a live region beside it, so TalkBack does not read it twice (review L8 of STA-3326).
