---
"@stackra/ai": minor
"@stackra/blocks": patch
---

The attachments pipeline hardened (review M4, M5, M6, L4 and L7 of STA-3331).

- `FileStore` binds each file to its person (`owner`) and scope, takes `served` headers (`servedHeadersOf`: only PNG,
  JPEG, GIF and WebP inline, everything else a download with a safe type, always `nosniff`), and its drivers must make
  keys unguessable and well formed (`isStoreKey`). Compatibility: `put`, `url` and `remove` now take `owner`, and `put`
  takes `served`.
- `checkImagePixels` and `imageSizeOf` refuse an image above `ATTACHMENT_LIMITS.maxImagePixels`, or with an unreadable
  header, on both halves before anything decodes it.
- `OfficeConverter.toText` takes `limits` and a `signal`; real converters must run sandboxed. `acceptAttachment`
  converts before storing, within a time limit, caps the text, and refuses a failed conversion (`conversion_failed`).
- `prepareAttachment` refuses a file over the size cap before reading it.
- In `@stackra/blocks`, a `store:` key must pass `isStoreKey`, and web file links follow the phone's rules (an app path,
  or an `https:` host on `allowedOrigins`, named beside the link).
