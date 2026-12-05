---
"@stackra/gen": patch
---

Gen's leftover cleanup in a member of an existing app checks every entry with `lstat`: a link (to a file, to a
folder, or broken) or any other non-regular entry is kept and named in the `generated_folder_authored_file`
warning, never followed, read or a crash. A leftover counts as gen's only when one of its first three lines is a
comment that opens with gen's notice, and only its first 2 KB are read; a file that merely quotes the notice is kept.
Gen's source scan (i18n references, anchors) skips a broken link or a link to a folder instead of crashing.
