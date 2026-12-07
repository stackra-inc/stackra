---
"@stackra/cli": minor
---

The code `stackra new action`, `stackra new query` and `stackra new model` write now matches the template's `notes`
example and passes the app's own checks unchanged (STA-3474):

- A `create` action requires its idempotency key (`Idempotency.Required`), as a create is not idempotent by itself.
  `update`, `delete` and other verbs keep an optional key.
- An action of another verb takes `--collection` to act on the collection instead of one row: no id in its input,
  `POST /<models>/<verb>` by the endpoint convention, and it answers how many rows it acted on. Without the flag it
  still loads one row by public id (`PUT /<models>/:<model>Id/<verb>`).
- A list query's input declares `limit` (1 to 100, 20 by default) and `cursor` itself instead of extending
  `CursorInput`, whose rules gen does not carry over from a published base.
- Actions and queries hold their service in an explicit field set after `super()`, not a parameter property.
- The generated tests no longer reject with `new Error`. Their stand-in services record what they were asked.
- The generated docs use the right article ("an audit entry").
- `--fields` takes two more types. `json` makes a `jsonb` column typed `Json`. `enum(<a>|<b>)` writes the model's
  `Enum.of` file in the module's `enums/` folder and a `t.enum` column. The action and query scaffolds read both kinds
  back from the model.
