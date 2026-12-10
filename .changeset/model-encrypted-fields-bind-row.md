---
"@stackra/model": minor
---

Encrypted fields can be bound to their row (STA-3977, F5 of the 9 December security audit; ADR 0476 as amended
2026-12-09). `HasEncryptedFields({ bindRow: true }, ...fields)` adds the row's primary key to each value's cipher
context (`<model key>.<field>[@<scope id>]#<row id>`). A ciphertext copied into another row of the same table and tenant
then no longer opens. New `encryptedBindRowOf(Model)` reads the setting.

Upgrade note: nothing changes for existing models, because the binding is opt-in. To turn it on for a model with
stored rows, set `bindRow: "migrating"`, run `EncryptedFieldsResealService.reseal(em, Model, { rebind: true })` until
its cursor is null, then set `bindRow: true` once a run reports `resealed: 0`. The model needs a single-column primary
key that is set before the first write, such as a `HasPublicId` id.
