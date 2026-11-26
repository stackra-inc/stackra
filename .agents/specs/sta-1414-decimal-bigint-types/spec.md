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
- FR-001 to FR-008: the branch diff and its tests, and the Postgres integration test
  `exact-numbers.record.int.test.ts`

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (ADR 0133 gains the 2026-11-26 amendment note)
- **Services touched**: none changed; a service whose model has an `@Int` number over a `bigint` column or an `@Num`
  number over a `numeric` column sees `stackra db diff` report `column_type` at its next gen release
- **Packages touched**: packages/foundation/contracts (`Decimal`); packages/foundation/validation (`decimal()`,
  `bigInt()`); packages/data/model (`ExactDecimalType`, `BigIntegerType`); packages/developer/gen (`TypeDesc` kinds
  `decimal` and `bigint`, the source reader, `emitSchemas`, `jsonSchemaOf`, `zodOfJsonSchema`, `emitEntities`,
  `postgresTypeOf`, `postgresTypeAgrees`); packages/data/database (blueprint doc comments and an integration test)
- **Public contract change**: additive exports: the type `Decimal` from `@stackra/contracts`; `decimal` and `bigInt`
  from `@stackra/validation`; `ExactDecimalType` and `BigIntegerType` from `@stackra/model`. `TypeDesc` (an exported
  gen type) gains the `decimal` and `bigint` kinds. Manifest JSON Schemas gain `x-stackra-type: decimal | bigint`.
  Behaviour change: `postgresTypeOf` maps an `@Num` number to `double precision` (was `numeric`), and
  `postgresTypeAgrees` no longer lets `integer` agree with `bigint` or `numeric` with `real` / `double precision`.
- **Cross-service events**: none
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
  `packages/foundation/validation/README.md`, `packages/data/model/README.md`, the blueprint doc comments, ADR 0133,
  a changeset (minor for contracts, validation, model and gen; patch for database)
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
   and the response encodes `"9007199254740993"`.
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
- **EC-05**: a `bigint` list (`readonly bigint[]`) reads as an array of the `bigint` kind.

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
- **FR-008**: ADR 0133 SHALL carry the amendment note settling decision 2's `@Decimal` as the `Decimal` type.

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN a field is typed `Decimal` THE generated schema SHALL accept plain decimal text unchanged and
  refuse a number, an exponent and `NaN`.
- **AC-002**: WHEN a field is typed `bigint` THE generated schema SHALL decode digit text to the exact `bigint` and
  `z.encode` SHALL write the digit text back.
- **AC-003**: WHEN a model with `Decimal` and `bigint` fields is persisted and loaded on Postgres THE values SHALL come
  back unchanged, and a float SHALL be refused before the column.
- **AC-004**: IF a `number` field sits on a `bigint` or `numeric` column THEN `stackra db diff` SHALL report
  `column_type`.
- **AC-005**: WHEN gen runs on a member with these fields THE `X$Check` assertion SHALL typecheck.
- **AC-006**: IF `@Int` or `@Num` is put on a `Decimal` or `bigint` field THEN gen SHALL refuse it with
  `shape_decorator_type_mismatch`.

## Success Criteria _(mandatory)_

- **SC-001**: `decimal.function.test.ts`, `big-int.function.test.ts`, `decimal.type.test.ts`,
  `exact-decimal.type.test.ts`, `big-integer.type.test.ts` prove FR-001 to FR-003 — verified by: unit
- **SC-002**: the gen tests (`create-source-reader`, `emit-schemas`, `json-schema-of`, `zod-of-json-schema`,
  `emit-entities`, `postgres-type-of`, `diff-schemas`) prove FR-004 to FR-007 and fail with the change reverted —
  verified by: unit
- **SC-003**: `exact-numbers.record.int.test.ts` proves AC-003 on a real Postgres — verified by: integration
- **SC-004**: a fixture member generated by the built CLI typechecks (`X$Check`) and round-trips the wire — verified
  by: manual (box 2)

## Compatibility and migration

- Existing generated code is unchanged for every existing field kind; the new kinds were refused before.
- `stackra db diff` is stricter: an `@Int` number over a `bigint` column, or an `@Num` number over `numeric` or `real`,
  now reports `column_type`. Fix: type the field `bigint` or `Decimal` (or change the column to `integer` / `double
precision` when the values fit). No core package or service model is affected (none has such a pairing).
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

None.

## Status history

- 2026-11-26 · — → Draft · Claude (STA-1414 session) · created from the issue and the gap notes
- 2026-11-26 · Draft → Clarified · Claude (STA-1414 session) · clarifications complete
- 2026-11-26 · Clarified → Planned · Claude (STA-1414 session) · plan.md
- 2026-11-26 · Planned → Tasked · Claude (STA-1414 session) · tasks.md
- 2026-11-26 · Tasked → Implementing · Claude (STA-1414 session) · T001 to T007 built on the branch
