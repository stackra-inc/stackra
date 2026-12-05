---
"@stackra/ui": patch
---

`ApprovalCard` moves focus to its status line once the pressed button is gone (answered or expired), on web and
native, so a keyboard or screen-reader user is not dropped at the top of the page (STA-3326). `@stackra/ui/native`
gains `focusOn`, for the native part.
