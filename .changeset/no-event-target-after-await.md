---
"@stackra/coding-standard": patch
"@stackra/oxlint-config": patch
---

New house rule `stackra/no-event-target-after-await`, at error in the base preset, so every member app's `oxlint .`
gets it. In an async React event handler it reports `event.currentTarget`, `event.target` and `event.form` read
after the first `await`: React clears them once the handler yields, so `new FormData(event.currentTarget)` after an
`await` reads `null` and throws. Read the form into a local before the first `await` (STA-3685).
