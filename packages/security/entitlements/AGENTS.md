<!--
Stackra file contract:
Purpose: the agent rules of @stackra/entitlements: where code goes, entries and barrels, package rules.
Boundary: documentation of packages/security/entitlements only.
Runtime: none
Governing contract: ADR 0215; ADR 0294; STA-1225 (grant by key); stackra-117 (STA-1247); ADR 0335 (edition bundles,
                    stackra-64).
-->

# AGENTS — @stackra/entitlements

The `Entitlement` kind, its ports and the plan driver of the pipeline's entitlement step. Member at
`packages/security/entitlements` (`tier:lib`), in the programming model v3.1 shape (ADR 0294, 0305). Entries `.`,
`./contracts`, `./node`, `./react` and `./testing`.

## Where code goes

| You are writing…              | It goes in…                                 |
| ----------------------------- | ------------------------------------------- |
| The kind base (`Entitlement`) | `src/core/bases/entitlement.base.ts`        |
| A port                        | `src/core/ports/<name>.port.ts`             |
| A driver                      | `src/core/drivers/<name>.driver.ts`         |
| A Postgres driver, migration  | `src/node/{drivers,database/migrations}/`   |
| A listener                    | `src/node/listeners/<name>.listener.ts`     |
| A refusal                     | `src/core/errors/<name>.error.ts`           |
| A function, an enum, a type   | `src/core/{functions,enums,types}/`         |
| A test helper                 | `src/testing/functions/`                    |
| A test                        | `__tests__/<name>.<kind>.test.ts` beside it |

## Entries and barrels

- `src/{core,contracts,testing}/index.ts` are stand-in barrels until gen writes the entry barrels (STA-339); add every new
  public file to its barrel and to that entry's `index.test.ts`.
- `EntitlementUsage` lives in `src/contracts/ports/` and is exported only from `./contracts`. `EntitlementSource`
  lives in `src/contracts/ports/` (its signature names the structural `EntitlementRef` and `EntitlementKey`) and is
  re-exported from `.` and `src/core/ports/` for old imports. `ENTITLEMENT_REGISTRY` stays internal; `isLimitGrant`
  and `limitOf` are public (stackra-117), so a service reuses them instead of repeating them.
- `planCatalogueOf` never refuses an unknown record kind: it keeps such rows in `extras`. Parse a new kind in the
  service that owns it, not here.
- `EntitlementSource#grant` takes a class or a key (STA-1225). A driver turns either into the key with
  `entitlementKey`, never by its own lookup, so a class and its key always answer the same record.
- A limit's `where` (`EntitlementFilter`, `./contracts`) is field equality on scalars only, checked at declaration and
  handed as is to `EntitlementUsage.count`; every place that counts (the plan driver, `LimitReservationService`) passes
  it (STA-913).

## This package

- Plug into `EntitlementCheck` from `@stackra/actions/contracts`; never add a second gate or reorder the pipeline.
- An entitlement is an option on a kind, never a model trait (final review H, R-61). Keys and label keys are derived;
  never add a `key` option.
- Flags (`@stackra/feature-flags`) and consent (`@stackra/consent`) are separate; a source never answers for them.
- No tenant word here (final review R-59): a grant is keyed by the id of the call's `scope` (the contracts `ScopeRef`),
  read in `PlanEntitlementCheckDriver.check`; never read the descriptor's `scopeId`. The ports keep the id until
  `@stackra/collaboration`, which passes its room's scope id, moves to the `ScopeRef` with them.
- Seat kinds, allowances, grace dates and ceilings are plan-catalogue data; never name a seat kind or a number in code.
- Rate-limit buckets are plan data too: `EntitlementRateLimitBudgetDriver` reads `rate_limit.<area>_per_minute` and
  `rate_limit.<area>_burst` by key in the call's `scope`; never put a request rate in code (STA-1477).
- Edition bundles (ADR 0335 d6): an edition's base entitlements reach its tiers only through `bundleEditionCatalogue`;
  never grant a base module by name in a driver, and never sell an unbundled one.
- A quota (`EntitlementKind.Quota`, stackra-309) names a meter and a `QuotaPeriod`; its total comes only from the
  `MeterTotals` port. Never let a quota-gated call through when no totals are bound or the totals cannot be read, and
  keep the allowance and the grace in the plan grant.
- `MeterTotals` has two drivers, picked by the host's configuration (ADR 0216, 2026-12-07 amendment, STA-3542):
  `service` (`ServiceMeterTotalsDriver`, the usage service through `MeterServiceChannel`, failing closed) and
  `postgres` (`PostgresMeterTotalsDriver` in `./node`, a day rollup that
  `RollUpMeterTotalOnUsageRecordedListener` fills only while it is the bound driver). The rollup is a quota reader,
  never a billing source; rating and billing stay in the usage service. Its SQL names the call's own owner in every
  statement, stays idempotent on the event id, and never stores a `unique` meter's value (only its SHA-256).
- A check that must never pass a limit holds the limit's lock (`LimitReservationService`, `SeatMeterService`).
- No parameter properties and no `#private` fields: apps typecheck this source under `erasableSyntaxOnly`.

## Rules that fail the build

- A package never imports an app, a service, `encore.dev`/`~encore/*`, or another package's `src/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- Coverage meets the shared gate (lines/functions 80, branches 70).

## PII

| Data        | Where                                   | Handling                                                        |
| ----------- | --------------------------------------- | --------------------------------------------------------------- |
| Scope id    | `EntitlementSource`, `EntitlementUsage` | A public id passed to the drivers; never stored or logged here. |
| Plan grants | `LimitReachedError` details             | The entitlement key and the caller's own limit; nothing else.   |
