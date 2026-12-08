<!-- Purpose: the agent rules of @stackra/iam: where code goes, entries and barrels, the package's fail-closed rules, its stores and PII handling. Boundary: documentation of packages/security/iam only. Runtime: none (Markdown). Governing contract: ADR 0208, 0132, 0333 (as amended by 0462), 0541; STA-933. -->

# AGENTS — @stackra/iam

Permissions, policies, roles and the embedded policy decision point (ADR 0208, 0132, 0333). Member at
`packages/security/iam` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305). Entries `.`,
`./contracts`, `./node`, `./react`, `./testing`.

## Where code goes

| You are writing…                              | It goes in…                                 |
| --------------------------------------------- | ------------------------------------------- |
| A port or a policy-as-data type               | `src/contracts/{ports,types,enums}/`        |
| A configuration class (`IamStoresConfig`)     | `src/config/`                               |
| A kind base (`Permissions`, `Policy`, `Role`) | `src/core/bases/`                           |
| An enum, a value, a registration function     | `src/core/{enums,values,functions}/`        |
| A driver (pipeline, scope, memory source)     | `src/core/drivers/`                         |
| The decision point or the client snapshot     | `src/core/services/`                        |
| An internal registry                          | `src/core/constants/`                       |
| The record-visibility query filter (server)   | `src/node/{drivers,functions,types}/`       |
| A Postgres store driver and its migration     | `src/node/{drivers,database/migrations}/`   |
| A server query service (existence-only query) | `src/node/services/`                        |
| A hook                                        | `src/react/permission/`                     |
| A test helper or the testing plugin           | `src/testing/constants/`                    |
| A test                                        | `__tests__/<name>.<kind>.test.ts` beside it |

## Entries and barrels

- `src/{contracts,core,node,react,testing}/index.ts` are stand-in barrels until gen writes the entry barrels
  (STA-339); add every new public file to its barrel and to that entry's `index.test.ts`.
- `src/contracts/` is the leaf; `core` imports `contracts`; `node`, `react` and `testing` import `core` through
  `#core/index`.
- `.` stays isomorphic: anything that reaches `@stackra/database` or `@stackra/model` (server only) goes in `./node`.
- The registries (`PERMISSION_REGISTRY`, `ROLE_REGISTRY`, `POLICY_REGISTRY`, `VISIBILITY_REGISTRY`) stay internal;
  never export them.
- IAM is permission-only and knows no segments (ADR 0462 decision 1): `Audience` is `ScopeRef | RoleRef`, and iam must
  never depend on `@stackra/segments`. Segments is an add-on above iam and rules; segment-targeted rules are
  `@stackra/rules` conditions.
- A contracts type a shape field may name ships its schema next to it, exported as `<Type>$` (`Audience$`, built on
  `@stackra/validation`'s `ScopeRef$`; ADR 0294 decision 26, STA-1284).

## This package

- Fail closed: an unknown scope node, an unconnected policy, a policy answer that is not a `Decision`, an unreachable
  source or a conditional deny without a fact source refuses or errors, never allows.
- A refusal to the caller is `ForbiddenError` with no reason; the `AccessExplanation` is for the audit only.
- Conditions are `@stackra/rules` trees evaluated by its `evaluate`; write no evaluator of condition trees here
  (ADR 0331 decisions 1 and 11). The one other reading is `whereOf` (`./node`), which translates a checked condition
  into a read's filter with `evaluate`'s semantics (a missing value matches `is_not_set` only); keep the two in step
  when rules adds an operator or a field type.
- Visibility never invents a default for a record no rule matches: `visibility` answers `Decision.Abstain`, and
  `visibleCondition` takes `unmatched` from the `registerVisibility` row, which has no default (ADR 0333 decision 7).
- **Existence-only query.** `ExistenceQueryService` selects the primary key and nothing else, never counts, and takes
  its `limit` from the caller (a setting); `existenceConditionsFor` (`see` or `exists`) feeds only it, never a read of
  fields or an aggregate. Aggregates stay `see`-filtered `CrudService` reads, guarded by `assertFieldsReadable`.
- The visibility filter only narrows: never add an option, flag or decorator that skips it (ADR 0333 d5, ADR 0327).
- A restricted permission never counts through a self-made grant; break-glass passes only `breakable` denies; a
  dimension value not in the projection fails closed. Durations and walls are data (settings, rules), never numbers here.
- **Owner (`HasOwner`).** The trait and `OwnerMacro` live in `./node` (they reach `@stackra/model` and
  `@stackra/database`). `ownerId` is caller data, never a system field; owner checks belong in a model's `Policy` (deny when `ownerId` is not the actor).
- **Roles at a node.** A consumer that checks a role rather than a permission (an approver, an escalation role)
  injects `RolesAtNode`; `IamRolesAtNodeDriver` answers it from the snapshot with the decision point's grant rule
  (held at or above the node, unexpired). Never list grants in the consumer.
- **Writing a grant.** `RoleGrants` (`./contracts`) is the one write port, for the operator bootstrap; the IAM service
  binds it and publishes the snapshot. Its drivers are `MemoryRoleGrantsDriver` (`.`, dev and tests) and
  `PostgresRoleGrantsDriver` (`./node`, `iam.role_grants`), picked by `IamStoresConfig.grants` (ADR 0541). The store
  authorises nothing: rank bound, step-up and audit are the IAM service's action's.
- **Stores (ADR 0541).** A store port joins `IamStoresConfig` when its `postgres` driver and migration land; `memory`
  is refused at boot in `preview`, `staging` and `production`. A tenant-owned table uses the database package's
  `rowLevelSecurity` on `tenant_id` (iam does not depend on tenancy at runtime), and every Postgres store ships a
  `*-isolation.int.test.ts` (skill `security-tenancy-isolation-test`). A Postgres driver writes no `app.*` setting:
  it reads the call's tenant and granted paths from the running transaction (ADR 0495). `@stackra/tenancy` is a
  dev dependency for those isolation tests only.
- No tenant vocabulary (R-59): scopes are the contracts `ScopeRef`. The access-control driver reads the call's
  `scope`; never read the descriptor's `scopeId` (it is going away).
- No parameter properties and no `#private` fields: apps typecheck this source under `erasableSyntaxOnly`.

- `test:mutation` (`stryker.config.mjs`, STA-2887) runs Stryker over `src/core/functions` (the `register-*` boot
  functions left out) with `vitest.stryker.config.ts`, the unit tier less the declaration-emit test, which cannot run
  from Stryker's sandbox. About four minutes; not in `test` or CI. Score on 2026-11-26: 79.35% (292 of 368 mutants
  killed), then 81.25% after tests for the security-relevant survivors (a write mixing writable and hidden fields, a
  non-public call, an unanchored selector, a second-person break-glass approval); `selects-permission` and
  `assert-fields-writable` at 100%. The weakest are `decode-policy-snapshot` (65%) and `policy-row-of` (67%). A new
  decision function keeps or raises the score; read `reports/mutation/mutation.html` for what survived.
- `test:int` (`vitest.int.config.ts`, which wraps `vitest.config.ts` in `intTier` from `@stackra/vitest-config/int`)
  runs the `.int.test.ts` files on a Testcontainers Postgres and needs Docker; `test` never runs them (STA-1570).

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data         | Where                                  | Handling                                                       |
| ------------ | -------------------------------------- | -------------------------------------------------------------- |
| Principal id | `Actor`, `AccessExplanation.principal` | A public id; passed to the source and the audit, never logged. |
| Grant holder | `iam.role_grants.principal`, `HeldGrant` | A public id, kept per tenant under row security; never logged. |
| Record facts | `RecordFacts.facts`                    | Read for one evaluation and dropped; never stored or logged.   |
| Rule values  | the filter `whereOf` builds            | Bound as query parameters; never written into SQL or logged.   |
