---
"@stackra/contracts": minor
"@stackra/validation": minor
"@stackra/model": minor
"@stackra/gen": minor
"@stackra/database": minor
"@stackra/app": patch
"@stackra/actions": patch
"@stackra/outbox": patch
---

Exact numbers in shapes and models (STA-1414, ADR 0133 decision 2 as amended 2026-11-26). `@stackra/contracts` adds
the `Decimal` type (decimal text such as `"12.50"`), and a shape or model field may now be typed `Decimal` or `bigint`.
Gen reads them as the new `decimal` and `bigint` value kinds: the generated schema uses `@stackra/validation`'s new
`decimal()` (plain decimal text; an exponent, `NaN` or a JSON number is refused) and `bigInt()` codec (digit text on
the wire, a `bigint` in code, the signed 64-bit range), the manifest marks them with `x-stackra-type`, a generated
client prints them back, and the entity metadata types them with `@stackra/model`'s new `ExactDecimalType` (`numeric`)
and `BigIntegerType` (`bigint`), which refuse a value they cannot hold exactly instead of rounding it.
`ExactDecimalType` compares the exact text for change tracking, so an update that changes only digits past a double's
precision is flushed. A `bigint` literal default (`start: bigint = 0n`) is a constant.

A `bigint` travels as its digit text through every runtime JSON path: `@stackra/contracts`' new `jsonText` writes
the HTTP answer of an action (`@stackra/app`'s `serveGuardedCall`), the output the Postgres and Valkey idempotency
stores keep (`@stackra/database`, `@stackra/actions`) and an outbox message's payload (`@stackra/outbox`), instead of
`JSON.stringify` throwing. Gen refuses a model field stored as JSON that holds a `bigint` (a `bigint[]`, a record or a
nested shape with one) with `bigint_in_json`: give each `bigint` a column of its own.

The number default is fixed: `stackra db diff` now maps an `@Num` number to `double precision`, the column of the new
`Blueprint` method `t.double(name)`, and no longer lets an `@Int` number agree with a `bigint` column or an `@Num`
number with a `numeric` one, since those values came back rounded (or, for `bigint`, as text); such a field reports
`column_type`. The fix is to type the field `bigint` or `Decimal`, or, for a float, to move the column to
`t.double(name)` (a `t.change` from `numeric`).
