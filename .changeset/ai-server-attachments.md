---
"@stackra/ai": minor
---

The assistant server's attachment path (ADR 0538, amendment of 2026-12-05 for the joined branches).
`createAssistantServer` takes `files` (`FileStore`) and `converter` (`OfficeConverter`), and the new
`AssistantServer.upload(caller, file)` checks, converts and keeps a file through `acceptAttachment` for the verified
person and scope, rate limited like a write. A `send` may name only files the store holds for its sender, within the
configured counts; anything else is refused as `invalid_message` before any model call. Checked files reach the model
as `store:<key>` links (`attachmentsLine`), which the history drops (`withoutTurnLines`). Compatibility: an
attachment's wire `id` now follows the store key rule (`isStoreKey`, so `att/<uuid>` passes and `..` does not), and
`acceptAttachment`'s `converter` is optional (an office file is `conversion_failed` without one).
