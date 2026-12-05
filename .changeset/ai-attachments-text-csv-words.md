---
"@stackra/ai": minor
"@stackra/blocks": minor
---

Attachment follow-ups (re-review R-L3 and R-L6, and the carried items of STA-3331).

- Text and CSV are checked to their last byte (`isTextFile`), not only the sniffed head.
- `csvSafeCell` and `csvSafeRows` neutralise cells a spreadsheet would run as formulas, for every export and preview.
- `imageSizeOf` grows a GIF's size by any frame that declares more than the logical screen.
- `OfficeConverter` may only be bound to an out-of-process converter; the time limit is a race on the event loop.
- `@stackra/blocks` ships words for every attachment refusal in seven languages (`attachmentRefusalKey`).
