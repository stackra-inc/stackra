---
"@stackra/ai": minor
"@stackra/ui": minor
"@stackra/blocks": minor
---

Tighter link and target rules from the re-review. `isAppPath` and `isSafeHref` refuse percent-encoded slashes and
backslashes (`/%2F/host`, `%5C`) and check the path again once decoded. `navigateTargetOf` compares the target's origin
with each `allowedOrigins` entry after the same normalisation (lowercase, punycode host, no trailing slash).
`answer.actions` opens a record only by its handle (`r1`) and runs a page action only when its key is in the new
`AssistantHost.pageActions`; the catalogue schema refuses other `open_record` and `page_action` targets too.
