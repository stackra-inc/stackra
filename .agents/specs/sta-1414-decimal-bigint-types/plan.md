# Implementation Plan: exact numbers: `Decimal` and `bigint` value kinds, and no number over a column it would round

**Spec**: `.agents/specs/sta-1414-decimal-bigint-types/spec.md` · **Linear**: STA-1414 · **Date**: 2026-11-26

**Input**: Feature specification from `.agents/specs/sta-1414-decimal-bigint-types/spec.md`

## Summary

`@stackra/contracts` gains the `Decimal` type; `@stackra/validation` the `decimal()` schema and the `bigInt()` codec;
`@stackra/model` the `ExactDecimalType` and `BigIntegerType` column types. Gen's `TypeDesc` gains the `decimal` and
`bigint` kinds; the source reader reads them (and a `bigint` literal default), and every emitter maps them: zod, JSON
Schema (with `x-stackra-type`), the client printer, the entity metadata and the drift map. The drift families stop
pairing a `number` with a `bigint` or `numeric` column.

## Technical Context

- **Language**: TypeScript (ESM)
- **Members**: `packages/foundation/contracts`, `packages/foundation/validation`, `packages/data/model`,
  `packages/developer/gen`, `packages/data/database` (docs and test only)
- **Testing**: vitest in `src/**/__tests__/`; the Postgres round trip is an `.int` test (Testcontainers)
- **Storage**: Postgres `numeric` and `bigint` through MikroORM custom types; no migration
- **Runtime target**: every member that declares shapes or models

## Constitution Check

| Law                                   | Result | Note                                                                          |
| ------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | validation and model import the contracts type; no new package edge           |
| Secrets (ADR 0009)                    | N/A    | none                                                                          |
| Security                              | PASS   | refusals name the value form only                                             |
| HTTP and events                       | PASS   | wire forms are strings; the manifest marks them with `x-stackra-type`         |
| Tenancy                               | N/A    | no table or policy                                                            |
| Delegation                            | PASS   | Claude only                                                                   |
| Not built yet (ADR 0011)              | N/A    | none                                                                          |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/` beside each subject                                     |
| Versions and catalogs                 | PASS   | no new dependency; one changeset                                              |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                             |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                                     |
| Docs and ADRs                         | PASS   | ADR 0133 amendment note, gen / validation / model READMEs, blueprint comments |

## Deploy modes

| Mode       | Behaviour                                      |
| ---------- | ---------------------------------------------- |
| SaaS       | same: build-time gen and in-process conversion |
| On-prem    | same                                           |
| Air-gapped | same; nothing calls out                        |

## Correctness properties

- **P-001**: Validates: AC-001, FR-001, FR-002 — `decimal()` returns plain decimal text unchanged and refuses `1e3`,
  `+1`, spaces, `NaN`, `Infinity`, a comma and any `number`
- **P-002**: Validates: AC-002, FR-002 — `bigInt()` decodes `"9007199254740993"` to `9007199254740993n`, takes a safe
  integer and a `bigint`, encodes the digit text, and refuses `2 ** 53`, a fraction and a value outside the signed
  64-bit range
- **P-003**: Validates: AC-003, FR-003, FR-006 — `ExactDecimalType` and `BigIntegerType` round-trip exact values and
  refuse, both ways, what they cannot hold; on Postgres the values come back unchanged and a float is refused
- **P-004**: Validates: AC-004, FR-007 — `postgresTypeAgrees("integer", "bigint")`, `("double precision", "numeric(10,
2)")` and `("numeric", "double precision")` are false; `diffSchemas` reports `column_type` for both number pairings
  and none for `Decimal`/`numeric(38, 9)` and `bigint`/`bigint`
- **P-005**: Validates: AC-005, FR-005 — the built CLI gens a fixture member whose `X$Check` typechecks and whose schema
  decodes and encodes the wire exactly
- **P-006**: Validates: AC-006, FR-004 — `@Num` on a `Decimal` is `shape_decorator_type_mismatch`, and the reader reads
  `Decimal`, `bigint`, `bigint[]` and a `0n` default
- **P-007**: Validates: AC-007, FR-009 — `ExactDecimalType.compareValues` is false for
  `"12345678901234567890.123456789"` against `…780` and for `"0.10000000000000000001"` against `"0.1"`, true for
  `"12.5"` against `"12.500000000"`; on Postgres an update past the 15th significant digit reloads as written
- **P-008**: Validates: AC-008, FR-010 — `jsonText` writes `9007199254740993n` as `"9007199254740993"` at any depth, and
  the HTTP answer, the Valkey and Postgres idempotency stores and `insertMessages` carry that text
- **P-009**: Validates: AC-009, FR-011 — a model field `bigint[]`, a record of `bigint`, or a nested, extended or union
  shape with a `bigint` is `bigint_in_json`, and `generateMember` writes no file
- **P-010**: Validates: AC-010, FR-012 — `t.double("weight")` compiles to `"weight" double precision`

## Architecture overview

A field type becomes a `TypeDesc` once, in the source reader; every emitter switches on it. Two kinds are added beside
`number`: `decimal` (text everywhere, `numeric`) and `bigint` (digit text on the wire, `bigint` in code and column).
The wire never carries a JSON number for either, because a JSON number is a double. The column types live in
`@stackra/model` (gen imports column types from there, as it does `GeoPointType`) and subclass MikroORM's own
`DecimalType` / `BigIntType` in string / bigint mode, adding the refusals. The drift families are narrowed to what a
JavaScript `number` holds exactly.

## Components and responsibilities

- `Decimal` (contracts `core/types`): the type, `` `${number}` ``.
- `decimal()`, `bigInt()` (validation `core/functions`): the schema and the codec generated code imports.
- `ExactDecimalType`, `BigIntegerType` (model `core/orm`): the column types.
- `TypeDesc` (gen `core/types`): the `decimal` and `bigint` kinds.
- `createSourceReader` (gen `node/functions`): the kinds, the `bigint` literal default, the messages.
- `emitSchemas`, `jsonSchemaOf`, `zodOfJsonSchema`, `emitEntities`, `postgresTypeOf`, `postgresTypeAgrees` (gen
  `core/functions`): the mappings.

## Files and folders

```text
packages/foundation/contracts/src/core/{index.ts,types/decimal.type.ts,functions/json-text.function.ts}
packages/foundation/contracts/src/core/{__tests__/index.test.ts,types/__tests__/decimal.type.test.ts,functions/__tests__/json-text.function.test.ts}
packages/foundation/validation/README.md
packages/foundation/validation/src/core/{index.ts,functions/decimal.function.ts,functions/big-int.function.ts}
packages/foundation/validation/src/core/{__tests__/index.test.ts,functions/__tests__/decimal.function.test.ts,functions/__tests__/big-int.function.test.ts}
packages/data/model/README.md
packages/data/model/src/core/{index.ts,orm/exact-decimal.type.ts,orm/big-integer.type.ts}
packages/data/model/src/core/{__tests__/index.test.ts,orm/__tests__/exact-decimal.type.test.ts,orm/__tests__/big-integer.type.test.ts}
packages/developer/gen/{README.md,AGENTS.md}
packages/developer/gen/src/core/types/type-desc.type.ts
packages/developer/gen/src/core/functions/{emit-schemas,json-schema-of,zod-of-json-schema,emit-entities,postgres-type-of,postgres-type-agrees,check-json-bigints,generate-member}.function.ts
packages/developer/gen/src/core/functions/__tests__/{emit-schemas,json-schema-of,zod-of-json-schema,emit-entities,postgres-type-of,diff-schemas,check-json-bigints,generate-member}.function.test.ts
packages/developer/gen/src/node/functions/create-source-reader.function.ts
packages/developer/gen/src/node/functions/__tests__/create-source-reader.function.test.ts
packages/data/database/README.md
packages/data/database/src/core/types/blueprint.type.ts
packages/data/database/src/core/records/blueprint.record.ts
packages/data/database/src/core/functions/__tests__/compile-migration.function.test.ts
packages/data/database/src/core/records/__tests__/exact-numbers.record.int.test.ts
packages/data/database/src/node/drivers/postgres-idempotency-store.driver.ts
packages/data/database/src/node/drivers/__tests__/postgres-idempotency-store.driver.int.test.ts
packages/runtime/app/src/server/functions/serve-guarded-call.function.ts
packages/runtime/app/src/server/functions/__tests__/serve-guarded-call.function.test.ts
packages/application/actions/src/node/drivers/valkey-idempotency-store.driver.ts
packages/application/actions/src/node/drivers/__tests__/valkey-idempotency-store.driver.test.ts
packages/runtime/outbox/src/node/functions/insert-messages.function.ts
packages/runtime/outbox/src/node/functions/__tests__/insert-messages.function.test.ts
apps/docs/src/docs/adr/0133-field-semantics-model-keys-rename-safe-fields-and-lifecycle-events.mdx
.changeset/exact-number-kinds.md
```

## Data models and migrations

none

## Contracts

- `@stackra/contracts`: `export type Decimal = `${number}``.
- `@stackra/validation`: `decimal(): ZodType<Decimal, string>`;
  `bigInt(): ZodCodec<ZodUnion<[ZodString, ZodNumber, ZodBigInt]>, ZodBigInt>`.
- `@stackra/model`: `class ExactDecimalType extends DecimalType<"string">`; `class BigIntegerType extends BigIntType<"bigint">`.
- `@stackra/gen`: `TypeDesc` adds `{ kind: "decimal" }` and `{ kind: "bigint" }`.
- Manifest JSON Schema: `{ type: "string", pattern: "^-?\\d+(\\.\\d+)?$", "x-stackra-type": "decimal" }` and
  `{ type: "string", pattern: "^-?\\d+$", "x-stackra-type": "bigint" }`; a `bigint` default is its digit text.

## Error handling

- Wire: zod issues from `decimal()` ("Expected a plain decimal such as 12.50") and `bigInt()`, surfaced as the usual
  validation refusal.
- Column: `RangeError` naming the value's form (`Decimal: "NaN" is not plain decimal text`, `bigint: … is outside the
signed 64-bit range of the column`), before the query runs or when a stored value cannot be read exactly.
- Gen: `shape_decorator_type_mismatch` for a number rule on an exact kind; `shape_number_kind` names the exact kinds.

## Security and tenancy

No tenant data, policy or secret is involved. Error messages carry the value's form, never a record id.

## Testing strategy

- AC-001, AC-002: the validation unit tests; `emit-schemas`, `json-schema-of`, `zod-of-json-schema` tests.
- AC-003: the model unit tests and `exact-numbers.record.int.test.ts` on Postgres (Testcontainers, in the stackra-demo
  container on box 2).
- AC-004: `postgres-type-of` and `diff-schemas` tests.
- AC-005: a fixture member generated by the built CLI on box 2: `tsc --noEmit` and a vitest decode/encode run.
- AC-006: `create-source-reader` test.
- AC-007: `exact-decimal.type.test.ts` (compareValues) and the update case of `exact-numbers.record.int.test.ts`.
- AC-008: `json-text`, `serve-guarded-call`, `valkey-idempotency-store`, `insert-messages` tests and the bigint case of
  `postgres-idempotency-store.driver.int.test.ts`.
- AC-009, AC-010: `check-json-bigints`, `generate-member` and `compile-migration` tests.
- Each gen behaviour test fails with its change reverted (PR notes); typecheck, oxlint and oxfmt on the touched
  packages.

## Rollout

One changeset: minor for `@stackra/contracts`, `@stackra/validation`, `@stackra/model`, `@stackra/gen` and
`@stackra/database` (`t.double`); patch for `@stackra/app`, `@stackra/actions` and `@stackra/outbox` (`jsonText`). A member picks the kinds up with the release; a member with a newly reported pairing retypes the
field.

## Delegation and risk plan

Claude only; one wave; route `spec-task`. R2. Follow-up candidates: carry a column's scale to `ExactDecimalType` (R-2);
a `Decimal` settings value type (R-3).

## ADRs

ADR 0133 (amendment note of 2026-11-26: `Decimal` is a type, `bigint` a shape type, the number mapping).

## Docs

`packages/developer/gen/README.md`, `packages/developer/gen/AGENTS.md`, `packages/foundation/validation/README.md`,
`packages/data/model/README.md`, `packages/data/database/README.md`, the blueprint comments, ADR 0133.

## Complexity tracking

none
