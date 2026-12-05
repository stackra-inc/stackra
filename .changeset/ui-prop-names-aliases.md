---
"@stackra/ui": minor
---

One name per concept for the busy state and an item's identity (STA-3297, ADR 0303 decision 7). Busy is `isLoading`
everywhere: ApprovalCard, QuestionnaireCard, ImportFlow and SaveBar take `isLoading`, and their old `isPending`,
`isSubmitting`, `isBusy` and `isSaving` still work as deprecated aliases. An item names itself with `id`, React Aria's
name: `BarListItem`, `BulletItem`, `SunburstItem`, `TreeDiagramItem`, `TreemapItem` and `SourceItem` take `id`, and their
old `key` still works as a deprecated alias (`ItemIdentity`, read through `itemIdOf`). Each alias is typed `@deprecated`,
behaves exactly like the new name, warns once in development, and is removed in `@stackra/ui` 0.36.0. Labels keep
`label`, `title` and `name`, each for one meaning (the README's "Prop names" section).

Migrate: rename `isPending`, `isSubmitting`, `isBusy` and `isSaving` on those four components to `isLoading`, and an
item's `key` to `id` on those six item types.
