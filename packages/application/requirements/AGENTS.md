<!--
Stackra file contract:
Purpose: the agent rules of @stackra/requirements: where code goes, entries, the package's invariants, PII.
Boundary: documentation only; the user-facing guide is README.md.
Runtime: none (Markdown)
Governing contract: ADR 0294, ADR 0305; ADR 0545 (owner answer 3); STA-3735.
-->

# AGENTS — @stackra/requirements

The Requirements Center (STA-3735). Member at `packages/application/requirements` (`tier:lib`), programming model v3.1.
Entries `.`, `./contracts`, `./node`, `./console`, `./testing`, `./assets/*`.

## Where code goes

| You are writing…                                         | It goes in…                                             |
| -------------------------------------------------------- | ------------------------------------------------------- |
| A port, an enum or a type hosts code against             | `src/contracts/{ports,enums,types}/`                    |
| Isomorphic logic, a schema, a refusal, a view            | `src/core/{functions,constants,errors,schemas,types}/`  |
| A kind of the module (action, query, event, model, …)    | its group under `src/node/`                             |
| A shipped driver of a port                               | `src/node/drivers/`                                     |
| A catalogue pack or a market overlay                     | `assets/data/requirements/` (`markets/<market>.json`)   |
| A label                                                  | `assets/lang/<locale>/requirements.json`, every locale  |
| The console page and its registration                    | `src/console/` (browser only; never imported by `node`) |
| A fake for consumers' tests                              | `src/testing/`                                          |
| A test                                                   | `__tests__/<name>.<kind>.test.ts` beside it             |

## Entries and barrels

`src/{contracts,core,node,testing}/index.ts` are stand-in barrels until gen writes them (STA-339); add every public file
to its barrel and to that entry's `__tests__/index.test.ts`.

## This package

- Never put a requirement, a store policy, a country or a wait time in code: they are catalogue data (the base pack, a
  market overlay or a setting). The engine names no market.
- Every text in a pack has `en` and `ar`; `resolveCatalogue` refuses a pack without them.
- `RequirementStateService` is the only writer of `RequirementState`; every change writes one audit entry, and every
  status move records `requirement.status_changed`. The audit table is append-only: migration 0002 revokes `UPDATE`, the `AppendOnly` trait refuses updates and deletes, and no code here deletes an entry.
- The scope is the call's. No input, path or body names a scope; the queue's `scopeId` is the state row's `tenantId`.
- The staff queue (`RequirementCase`) is written only inside a platform isolation call (`RequirementCaseService.sync`)
  and holds ids, statuses and dates only.
- Fail closed: the shipped probe and listing drivers never pass a check; an unknown checker, an unset platform team list
  or an unknown team fails; the gate never opens on a broken catalogue.
- Gating settings (`market`, `disabled`, `optional`, `platformTeamIds`) stay at the platform and product levels.
- No parameter properties and no `#private` fields (services typecheck under `erasableSyntaxOnly`); never import
  `@mikro-orm/*`.

## PII

| Data                | Where                                                   | Handling                                                     |
| ------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| Attested answers    | `requirement_states.answer`, `requirement_audit_entries.detail` | Business data the member typed (a D-U-N-S number, a legal name, a URL); no personal data expected |
| Actor ids           | `requirement_audit_entries.actor_id`                    | Public ids, pseudonymous                                     |
| Support messages    | the `requirement.support_requested` event (outbox) only | The member's own words to support; no model here stores them; the outbox keeps the event until delivery |
