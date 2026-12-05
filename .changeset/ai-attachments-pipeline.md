---
"@stackra/ai": minor
"@stackra/blocks": minor
---

The assistant's attachments pipeline (STA-3331, ADR 0538 decision 28 and the plan's step 3.6).

- `@stackra/ai/contracts`: `checkAttachment` (type, size, counts and a content sniff: a file whose bytes are not what
  its type claims is refused), `sniffMediaType`, `fitWithin` (an image's long edge down to 1,568 or 2,576 pixels,
  never up), `ATTACHMENT_MEDIA_TYPES`, and the `FileStore` and `OfficeConverter` ports.
- `@stackra/ai`: `acceptAttachment`, the server half: it checks the received bytes again, keeps an accepted file in
  the product's `FileStore` under the scope, returns its wire reference and `store:<key>` link, and turns an office
  file into text through the `OfficeConverter`; `MemoryFileStoreDriver` and `MockOfficeConverterDriver` for tests.
- `@stackra/ai/client`: `prepareAttachment`, the client half: the same checks before an upload, and a large image
  resized through the host's `ImageResizer`.
- `@stackra/blocks`: a `store:<key>` file link now opens through the host's new `openFile(key)` verb on web and phone;
  without it the file shows its name only.
