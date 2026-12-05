---
"@stackra/cli": patch
---

`stackra check`'s format phase no longer passes when oxfmt exits 2. The phase always passes
`--no-error-on-unmatched-pattern`, so oxfmt answers 0 when nothing is left to check; exit 2 means a file it could not
parse, which now fails the phase with an `exit` finding next to any file oxfmt listed as not formatted.
