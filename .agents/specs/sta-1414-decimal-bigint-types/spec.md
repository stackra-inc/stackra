# Feature Specification: exact numbers: `Decimal` and `bigint` value kinds, and no number over a column it would round

**Feature Branch**: `figentra/sta-1414-decimal-bigint-types`

**Created**: 2026-11-26

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader

**Linear**: STA-1414

**Linear project**: Stackra · product needs 2026-10-26

**Clarifications status**: complete

**Analyze**: —

**Input**: A shape or model field holding money-like amounts, rates or large counts could only be a JavaScript
`number`. The shape compiler read no `Decimal` type and refused `bigint`, and `stackra db diff` let an `@Int` number
agree with a `bigint` column and an `@Num` number with a `numeric` one, so a value past 2^53 or an exact decimal came
back rounded (and a Postgres `bigint` came back as text in a field typed `number`). ADR 0133 decision 2 named `@Decimal`;
the v3 note (ADR 0294) left it unsettled. The data-layer gap analysis (mo19, mo20) asked for `Decimal` / `bigint`
value types, the gen number default fix and the value-type kind.

### Sources

- ADR 0133 decision 2 and its v3 note (`@Decimal` not settled); ADR 0294 decision 26 (the shape compiler maps platform
  types); ADR 0095 (types are the rules); ADR 0159 (the migration owns the column type); ADR 0220 (money in minor units)
- `packages/developer/gen/src/core/functions/postgres-type-agrees.function.ts` before this change (`integer` agreed
  with `bigint`; `numeric` with `real` and `double precision`) and its test asserting it
- `packages/developer/gen/src/core/functions/postgres-type-of.function.ts` before this change (`@Num` mapped to
  `numeric`, read back through the ORM's `double`)
- `packages/developer/gen/src/node/functions/create-source-reader.function.ts` before this change (`bigint` and
  `Decimal` were `shape_unknown_type`)
- MikroORM 7.2.5 `DoubleType` (`+value`) and `BigIntType` (mode-dependent), read in the installed package
- FR-001 to FR-012: the branch diff and its tests, and the Postgres integration test
  `exact-numbers.record.int.test.ts`
- FR-009 to FR-012: the STA-1414 review findings of 2026-11-26 (MikroORM 7.2.5 `DecimalType.compareValues` compares
  doubles when the metadata names no precision; `Response.json` and `JSON.stringify` throw on a `bigint`; `Blueprint`
  had no `double precision` column)

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (ADR 0133 gains the 2026-11-26 amendment note)
- **Services touched**: none changed; a service whose model has an `@Int` number over a `bigint` column or an `@Num`
  number over a `numeric` column sees `stackra db diff` report `column_type` at its next gen release
- **Packages touched**: packages/foundation/contracts (`Decimal`); packages/foundation/validation (`decimal()`,
  `bigInt()`); packages/data/model (`ExactDecimalType`, `BigIntegerType`); packages/developer/gen (`TypeDesc` kinds
  `decimal` and `bigint`, the source reader, `emitSchemas`, `jsonSchemaOf`, `zodOfJsonSchema`, `emitEntities`,
  `postgresTypeOf`, `postgresTypeAgrees`, `checkJsonBigints`); packages/data/database (`Blueprint.double`, the
  Postgres idempotency store's `jsonText`, an integration test); packages/runtime/app (`serveGuardedCall` answers
  through `jsonText`); packages/application/actions (the Valkey idempotency store); packages/runtime/outbox
  (`insertMessages`)
- **Public contract change**: additive exports: the type `Decimal` and the function `jsonText` from
  `@stackra/contracts`; the `Blueprint` method `double(name)` of `@stackra/database`; `decimal` and `bigInt`
  from `@stackra/validation`; `ExactDecimalType` and `BigIntegerType` from `@stackra/model`. `TypeDesc` (an exported
  gen type) gains the `decimal` and `bigint` kinds. Manifest JSON Schemas gain `x-stackra-type: decimal | bigint`.
  Behaviour change: `postgresTypeOf` maps an `@Num` number to `double precision` (was `numeric`), and
  `postgresTypeAgrees` no longer lets `integer` agree with `bigint` or `numeric` with `real` / `double precision`.
  A new gen refusal `bigint_in_json`. An action's HTTP answer, a kept idempotent output and an outbox payload write a
  `bigint` as its digit text instead of throwing (a 500 before).
- **Cross-service events**: an event field typed `bigint` reaches the outbox as digit text, which the consumer's
  `bigInt()` codec decodes; no existing event has one
- **Tenancy and data**: no schema or migration of any package changes; the new column types change how a value is
  converted, not where it is stored or who reads it
- **Security and privacy**: none; the refusals name the value's form, not a record
- **Secrets**: none
- **ADR needed**: no new ADR; an amendment note of 2026-11-26 on ADR 0133 settles decision 2's `@Decimal` as the
  `Decimal` type and adds `bigint` (approver to confirm)
- **New dependencies**: none (zod and MikroORM are already dependencies of the packages that use them)
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: `packages/developer/gen/README.md` (platform field types and the numbers paragraph),
  `packages/foundation/validation/README.md`, `packages/data/model/README.md`, `packages/data/database/README.md`
  (`t.double`), `packages/developer/gen/AGENTS.md` (`checkJsonBigints`), the blueprint doc comments, ADR 0133, a
  changeset (minor for contracts, validation, model, gen and database; patch for app, actions and outbox)
- **Lane**: full (new public types and exports in four packages and a stricter `stackra db diff`)
- **Change risk**: R2 (a stricter drift check may newly report existing models; the generated code of existing fields
  is unchanged)

## Glossary _(full lane)_

- **Exact number**: a value the wire, the code and the column hold without rounding: `Decimal` text or a `bigint`.
- **Value kind**: a `TypeDesc` kind, the shape compiler's reading of a field type (`number`, `decimal`, `bigint`, …).
- **Plain decimal text**: an optional `-`, digits and an optional fraction; no exponent, `+`, spaces, `NaN` or
  `Infinity`.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A rate stays exact (Priority: P1)

A member author types a field `rate: Decimal`. The generated schema accepts `"12345678901234567890.123456789"` and
refuses `0.1` and `"1e3"`, the model stores it in a `numeric` column and loads the same text back.

**Why this priority**: an exact decimal was impossible; `@Num` read a `numeric` column back through a float.

**Independent Test**: gen a fixture member with `Decimal` fields, typecheck `X$Check`, parse and encode the wire; round
trip through Postgres.

**Acceptance Scenarios**:

1. **Given** `rate: Decimal`, **When** gen runs, **Then** the schema is `decimal()`, the manifest pattern is plain
   decimal text with `x-stackra-type: decimal`, and the entity metadata is `{ type: ExactDecimalType }`.
2. **Given** a `numeric(38, 9)` column, **When** `"12345678901234567890.123456789"` is persisted and read back, **Then**
   the same text returns; a `number` is refused before it reaches the column.

---

### User Story 2 - A ledger position past 2^53 stays exact (Priority: P1)

A member author types `position: bigint` and `start: bigint = 0n`. The wire carries digit text, code holds a `bigint`,
the column is `bigint`.

**Independent Test**: as Story 1, with `9007199254740993n` and both ends of the signed 64-bit range.

**Acceptance Scenarios**:

1. **Given** `position: bigint`, **When** `"9007199254740993"` arrives, **Then** the model holds `9007199254740993n`
   and the HTTP answer of an action returning it (through `serveGuardedCall`) carries `"9007199254740993"`, as do the
   idempotency store's kept output and an outbox payload.
2. **Given** `start: bigint = 10n`, **When** gen runs, **Then** the schema default is `10n` and the manifest default
   `"10"`.

---

### User Story 3 - A number over a column it would round is reported (Priority: P1)

An operator runs `stackra db diff` on a member whose `@Int` field sits on a `bigint` column.

**Acceptance Scenarios**:

1. **Given** an `@Int` field over `bigint` and an `@Num` field over `numeric(12,2)`, **When** the diff runs, **Then**
   both are `column_type`; a `Decimal` over `numeric(38,9)` and a `bigint` over `bigint` agree.

---

### Edge Cases

- **EC-01**: `@Int` or `@Num` on a `Decimal` or `bigint` field is `shape_decorator_type_mismatch`.
- **EC-02**: a rule-less `number` keeps `shape_number_kind`; its fix now names `Decimal` and `bigint`.
- **EC-03**: a JSON client may send a safe-integer `number` for a `bigint`; an unsafe one is refused.
- **EC-04**: Postgres pads a fraction to the column's scale (`"-0.05"` reads back `"-0.050000000"`); the text stays
  exact. A fraction longer than the scale is rounded by Postgres (R-2).
- **EC-05**: a `bigint` list (`readonly bigint[]`) reads as an array of the `bigint` kind. On a model it would be a
  `jsonb` column, which the ORM writes with `JSON.stringify`, so gen refuses it (`bigint_in_json`), as it does a
  `bigint` anywhere inside a model's JSON field; in an action's input or output it is fine.
- **EC-06**: an update that changes only digits past a double's precision is flushed: `ExactDecimalType` compares the
  exact text, never the ORM's float comparison (gen's metadata names no precision, so MikroORM's `DecimalType` would
  compare doubles and call the values equal).

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: THE `@stackra/contracts` entry SHALL export the type `Decimal`, decimal text that refuses a `number` at
  compile time.
- **FR-002**: THE `@stackra/validation` entry SHALL export `decimal()`, accepting plain decimal text only and typed
  `Decimal`, and `bigInt()`, a codec between digit text (or a safe integer or `bigint`) and a `bigint` in the signed
  64-bit range.
- **FR-003**: THE `@stackra/model` entry SHALL export `ExactDecimalType` and `BigIntegerType`, which convert without a
  `number` and refuse in both directions a value they cannot hold exactly.
- **FR-004**: WHEN a shape field is typed `Decimal` (of a `@stackra/*` package) or `bigint` THE source reader SHALL read
  the `decimal` or `bigint` kind, a `bigint` literal default as its digit text and literal, and a `bigint[]` as an array.
- **FR-005**: THE generated schema SHALL use `decimal()` and `bigInt()`, the manifest JSON Schema a string pattern with
  `x-stackra-type`, and a generated client SHALL print them back, a `bigint` default as a literal.
- **FR-006**: THE entity metadata SHALL type a `Decimal` field `ExactDecimalType` and a `bigint` field `BigIntegerType`.
- **FR-007**: THE drift map SHALL give `numeric` for `Decimal`, `bigint` for `bigint`, `double precision` for `@Num`
  and `integer` for `@Int`, AND `postgresTypeAgrees` SHALL NOT let `integer` agree with `bigint` or `numeric` / `double
precision` agree with each other or with `real`.
- **FR-008**: ADR 0133 SHALL carry the amendment note settling decision 2's `@Decimal` as the `Decimal` type (example-only: a document, checked by review, no property).
- **FR-009**: `ExactDecimalType.compareValues` SHALL compare the exact decimal text (ignoring leading integer zeros,
  trailing fraction zeros and the sign of zero), never through a `number`.
- **FR-010**: `@stackra/contracts` SHALL export `jsonText`, JSON text with every `bigint` as its digit text, AND
  `serveGuardedCall`, the Postgres and Valkey idempotency stores and `insertMessages` SHALL write JSON through it.
- **FR-011**: WHEN a model or model-addition field stored as JSON holds a `bigint` at any depth THE gen run SHALL refuse
  it with `bigint_in_json` and write no file.
- **FR-012**: THE `Blueprint` SHALL offer `double(name)`, a `double precision` column, the column an `@Num` number maps
  to.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a field is typed `Decimal` THE generated schema SHALL accept plain decimal text unchanged and
  refuse a number, an exponent and `NaN`.
- **AC-002**: WHEN a field is typed `bigint` THE generated schema SHALL decode digit text to the exact `bigint` and
  `z.encode` SHALL write the digit text back.
- **AC-003**: WHEN a model with `Decimal` and `bigint` fields is persisted and loaded on Postgres THE values SHALL come
  back unchanged, and a float SHALL be refused before the column.
- **AC-004**: IF a `number` field sits on a `bigint` or `numeric` column THEN THE diff SHALL report `column_type`
  (`stackra db diff`).
- **AC-005**: WHEN gen runs on a member with these fields THE `X$Check` assertion SHALL typecheck.
- **AC-006**: IF `@Int` or `@Num` is on a `Decimal` or `bigint` field THEN THE gen run SHALL refuse it with
  `shape_decorator_type_mismatch`.
- **AC-007**: WHEN a `Decimal` changes only past the 15th significant digit THE flush SHALL write it, and the
  reloaded value SHALL be the new text.
- **AC-008**: WHEN an action's output holds a `bigint` THE runtime SHALL write its digit text in the HTTP answer, the
  kept idempotent output and an outbox payload.
- **AC-009**: IF a model field is `bigint[]` or holds a `bigint` inside JSON THEN THE gen run SHALL refuse it with
  `bigint_in_json`.
- **AC-010**: WHEN a migration calls `t.double(name)` THE compiled column SHALL be `double precision`.

## Success Criteria _(mandatory)_

- **SC-001**: `decimal.function.test.ts`, `big-int.function.test.ts`, `decimal.type.test.ts`,
  `exact-decimal.type.test.ts`, `big-integer.type.test.ts` prove FR-001 to FR-003 — verified by: unit
- **SC-002**: the gen tests (`create-source-reader`, `emit-schemas`, `json-schema-of`, `zod-of-json-schema`,
  `emit-entities`, `postgres-type-of`, `diff-schemas`) prove FR-004 to FR-007 and fail with the change reverted —
  verified by: unit
- **SC-003**: `exact-numbers.record.int.test.ts` proves AC-003 on a real Postgres — verified by: integration
- **SC-004**: a fixture member generated by the built CLI typechecks (`X$Check`) and round-trips the wire — verified
  by: manual (box 2)
- **SC-005**: `exact-decimal.type.test.ts` (compareValues) and the update case of `exact-numbers.record.int.test.ts`
  prove FR-009 / AC-007 and fail with the override removed — verified by: unit, integration
- **SC-006**: `json-text.function.test.ts`, the bigint cases of `serve-guarded-call.function.test.ts`,
  `valkey-idempotency-store.driver.test.ts`, `insert-messages.function.test.ts` and
  `postgres-idempotency-store.driver.int.test.ts` prove FR-010 / AC-008 and fail with `JSON.stringify` /
  `Response.json` back — verified by: unit, integration
- **SC-007**: `check-json-bigints.function.test.ts` and the `generate-member` case prove FR-011 / AC-009; the
  `compile-migration` case proves FR-012 / AC-010; each fails with its change reverted — verified by: unit

## Compatibility and migration

- Existing generated code is unchanged for every existing field kind; the new kinds were refused before.
- `stackra db diff` is stricter: an `@Int` number over a `bigint` column, or an `@Num` number over `numeric` or `real`,
  now reports `column_type`. Fix: type the field `bigint` or `Decimal`, or move the column to `integer` / `t.double`
  (`double precision`, a `t.change` from `numeric`) when the values fit. No core package or service model is affected (none has such a pairing).
- A client generated before this release decodes a `Decimal` field as a plain pattern string and a `bigint` field as a
  string; regenerating gives `decimal()` and the `bigInt()` codec.

## Risks

- **R-1**: Members with existing `@Int`-over-`bigint` or `@Num`-over-`numeric` models see new drift reports; the
  changeset and the gen README name the fix.
- **R-2**: Postgres rounds a fraction longer than the column's scale; the shape does not know the scale (the migration
  owns it, ADR 0159). A follow-up may carry the scale to the ORM type.
- **R-3**: A `Decimal` setting is still `settings_unsupported_type`; settings keep their own value types.

## Out of scope

- Decimal arithmetic (use `@stackra/support`'s `Quantity` or `@stackra/money`).
- `@Phone`, `@Computed` (ADR 0133 decision 2, still unsettled).
- A `Decimal` or `bigint` settings value type.

## Assumptions

- `pg` returns `numeric` and `int8` as text (its defaults; no type parser overrides them in Stackra).

## Open questions

None.

## Amendments

- 2026-11-26 · review fixes (STA-1414 review): `ExactDecimalType.compareValues` (FR-009), `jsonText` on the runtime
  JSON paths (FR-010), `bigint_in_json` (FR-011) and `Blueprint.double` (FR-012) added; the scope stays the item's.

## Status history

- 2026-11-26 · — → Draft · Claude (STA-1414 session) · created from the issue and the gap notes
- 2026-11-26 · Draft → Clarified · Claude (STA-1414 session) · clarifications complete
- 2026-11-26 · Clarified → Planned · Claude (STA-1414 session) · plan.md
- 2026-11-26 · Planned → Tasked · Claude (STA-1414 session) · tasks.md
- 2026-11-26 · Tasked → Implementing · Claude (STA-1414 session) · T001 to T007 built on the branch
