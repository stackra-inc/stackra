---
"@stackra/experience": minor
---

`ExperienceKind.Answer` and `BlockCategory.Assistant` (ADR 0538 decisions 19 and 20): an assistant's answer is an L2
document of kind `answer`, so `validateDocument` checks it against blocks declared with `kinds: [ExperienceKind.Answer]`
and refuses a page block inside it (`kind_not_allowed`). Answer blocks sit in the `assistant` palette group, which no
page builder offers.
