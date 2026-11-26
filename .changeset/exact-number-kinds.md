---
"@stackra/contracts": minor
"@stackra/validation": minor
"@stackra/model": minor
"@stackra/gen": minor
"@stackra/database": patch
---

Exact numbers in shapes and models (STA-1414, ADR 0133 decision 2 as amended 2026-11-26). `@stackra/contracts` adds
the `Decimal` type (decimal text such as `"12.50"`), and a shape or model field may now be typed `Decimal` or `bigint`.
Gen reads them as the new `decimal` and `bigint` value kinds: the generated schema uses `@stackra/validation`'s new
`decimal()` (plain decimal text; an exponent, `NaN` or a JSON number is refused) and `bigInt()` codec (digit text on
the wire, a `bigint` in code, the signed 64-bit range), the manifest marks them with `x-stackra-type`, a generated
client prints them back, and the entity metadata types them with `@stackra/model`'s new `ExactDecimalType` (`numeric`)
and `BigIntegerType` (`bigint`), which refuse a value they cannot hold exactly instead of rounding it. A `bigint`
literal default (`start: bigint = 0n`) is a constant. The number default is fixed: `stackra db diff` now maps an `@Num`
number to `double precision` and no longer lets an `@Int` number agree with a `bigint` column or an `@Num` number with
a `numeric` one, since those values came back rounded (or, for `bigint`, as text); such a field reports
`column_type`, and the fix is to type it `bigint` or `Decimal`.
