---
"@stackra/ui": minor
---

`AttachmentCard` shows an upload's virus check, on web and native (STA-3799). The new `scan` prop takes `AttachmentScan`:

- `scanning`: the card says "Checking for viruses" beside a spinner, as a polite status. The file can't be opened or downloaded until the check ends.
- `blocked`: the file failed the check. The card shows the danger tone, a shield mark and "Blocked: it failed the virus check" as an alert. It shows no preview, and only the remove button stays.

A failed upload, or an upload still running, shows before the check. The words are in all seven languages. The kit registers the `shield-alert` mark itself on both runtimes.
