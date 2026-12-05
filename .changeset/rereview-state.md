---
"@stackra/ui": minor
"@stackra/blocks": minor
---

From the re-review: a pressed decision stays pending when the list remounts (the pressed tokens live in one store per
client); the composer puts a send's text back when its write fails before anything streams; no "answered"
announcement for an answer a history rebuild brought back; and `Rating` and `DiffReview` draw an app's own `star`,
`check-check` or `arrow-right` when its registry holds one, using their own drawings only for the ones it lacks.
