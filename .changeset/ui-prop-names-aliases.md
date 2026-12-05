---
"@stackra/ui": minor
---

One name per concept for the busy state and an item's identity (STA-3297, ADR 0303 decision 7). Busy is `isLoading`
everywhere: ApprovalCard, QuestionnaireCard, ImportFlow and SaveBar take `isLoading`, and their old `isPending`,
`isSubmitting`, `isBusy` and `isSaving` still work as deprecated aliases. An item names itself with `id`, React Aria's
name: `BarListItem`, `BulletItem`, `SunburstItem`, `TreeDiagramItem`, `TreemapItem` and `SourceItem` take `id`, and their
old `key` still works as a deprecated alias (`ItemIdentity`, read through `itemIdOf`). Each alias is typed `@deprecated`,
reads like the new name and warns once in development. The aliases ship in this release (0.34.0) and are removed two
minor releases later, in 0.36.0. Labels keep `label`, `title` and `name`, each for one meaning (the README's "Prop
names" section).

Types: the six item types stay interfaces that extend `ItemIdentity`, so `interface Row extends BarListItem` still
compiles. `key`, required before, is now optional beside an optional `id`: code that read `item.key` as a `string`
reads `itemIdOf(item)` instead, and `itemIdOf` warns in development when an item gives both names or neither.

Migrate: rename `isPending`, `isSubmitting`, `isBusy` and `isSaving` on those four components to `isLoading`, and an
item's `key` to `id` on those six item types.
