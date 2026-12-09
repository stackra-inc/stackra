<!--
Stackra file contract:
Purpose: the reader guide of @stackra/requirements, the Requirements Center: what it holds, how a member moves through
         it, how the catalogue is configured, the ports a host binds, the publishing gate, and how it is tested.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0545 (owner answer 3); ADR 0294; STA-3735.
-->

# @stackra/requirements

The **Requirements Center**: a guided, checkable list of everything a member must finish before something goes live,
starting with store enrolment and publishing for a member's own branded mobile app (ADR 0545, owner answer of
8 December 2026). Each member scope sees, per store, every requirement with its status, its next step, guided steps
with links, the documents needed and the typical wait. Requirements are proven by an automatic check where the
platform can verify them, and attested by the member with a recorded answer otherwise. Each one can open a support
conversation, staff see a queue of members who are stuck, and Notify reminds a member who has gone quiet. The mobile
job refuses a member's own-account build until the store's required items are done.

**Tier:** `tier:lib` (`packages/application/requirements`), programming model v3.1 (ADR 0294, 0305). Entries `.`,
`./contracts`, `./node`, `./console`, `./testing` and `./assets/*`.

## What is here

| Entry         | Symbols                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| `./contracts` | enums `RequirementStatus`, `RequirementStore`, `RequirementCheckKind`, `RequirementChecker`, `AttestationAnswerKind`, `RequirementAuditKind`, `StuckReason`; catalogue types; ports `RequirementCatalogueSource`, `StoreConnectionProbe`, `StoreListingSource`, `SupportDesk` |
| `.`           | `resolveCatalogue`, `checklistOf`, `missingFor`, `canMoveTo`, `checkAnswer`, `stuckReasonOf`, the check outcomes, the catalogue schemas, the refusals, `RequirementsOverview` |
| `./node`      | `RequirementsModule`, `RequirementsSettings`, the models (`RequirementState`, `RequirementAuditEntry`, `RequirementCase`) and migrations, the actions, the queries, the events, the services, the shipped drivers, `requirementsGateOf` |
| `./console`   | `register` (the console page and its link), `RequirementsCenterPage`, `requirementsApiOf`, `REQUIREMENTS_NAV_LABELS` |
| `./testing`   | `StoreConnectionProbeFake`, `StoreListingSourceFake`, `SupportDeskFake`                                        |

## Statuses

`not_started` (no row yet) → `in_progress` → `waiting_on_store` → `done`. `canMoveTo` holds the whole rule; a done
requirement goes back to in progress only when a later check fails. Starting or completing a requirement waits on its
dependencies. Completing an attested requirement needs its recorded answer; completing an automatic one needs a passed
check. Every change writes one append-only audit entry (`requirement_audit_entries`, `UPDATE` revoked) and records
`requirements.requirement.status_changed.v1` when the status moves.

## Endpoints

| Method and path                                  | Key                                | Permission      |
| ------------------------------------------------ | ---------------------------------- | --------------- |
| `GET /app/requirements`                          | `requirements.requirement.list`    | `read` (L0)     |
| `GET /app/requirements/:requirementId/history`   | `requirements.requirement.history` | `read` (L0)     |
| `POST /app/requirements/:requirementId/start`    | `requirements.requirement.start`   | `work` (L1)     |
| `POST /app/requirements/:requirementId/waiting`  | `requirements.requirement.wait`    | `work` (L1)     |
| `POST /app/requirements/:requirementId/check`    | `requirements.requirement.check`   | `work` (L1)     |
| `POST /app/requirements/:requirementId/support`  | `requirements.requirement.support` | `work` (L1)     |
| `POST /app/requirements/:requirementId/attest`   | `requirements.requirement.attest`  | `attest` (L2)   |
| `POST /app/requirements/:requirementId/complete` | `requirements.requirement.complete`| `attest` (L2)   |
| `GET /app/requirements/stuck`                    | `requirements.requirement.stuck`   | case `read` (L1)|

The scope is always the call's; no input names it. The reminder job, `requirements.requirement.remind`, runs daily per
scope with a system-held permission.

## The catalogue is configuration

The catalogue is data, never code:

1. **The base pack**, `assets/data/requirements/stores.json`: 17 store requirements (D-U-N-S number, Apple and Google
   organisation accounts, App Store Connect and Play Console access, your own Apple team, app identity, listing and
   screenshots, seller checks, privacy and data-safety answers, age rating, privacy and support URLs, distinctness
   answers, review sign-in, first submission), each with English and Arabic texts, steps, links, documents, typical
   wait, check and dependencies.
2. **A market overlay** (a market pack for the Requirements Center), named by the `market` setting: patches merged
   over the base by id, new requirements, or removals. Bundled overlays live in `assets/data/requirements/markets/`;
   a host may serve its own through `RequirementCatalogueSource`.
3. **Dashboard settings** (`RequirementsSettings`, key `requirements`): `market`, `disabled`, `optional`,
   `platformTeamIds`, `platformLegalNames`, `remindAfterDays` and `stuckAfterDays`, all at the platform and product
   levels only, so a member can never switch a requirement off for itself or keep itself off the staff queue. The team
   and legal-name checks fail closed until the platform's ids and names are set.

`resolveCatalogue` validates the result whole: every text in English and Arabic, known dependencies, no cycle. A bad
pack fails loudly (`CatalogueInvalidError`) rather than show a half catalogue.

## Ports a host binds

| Port                         | Shipped driver                          | Replace it with                                              |
| ---------------------------- | --------------------------------------- | ------------------------------------------------------------ |
| `RequirementCatalogueSource` | `BundledRequirementCatalogueSourceDriver` | a dashboard-edited catalogue store                          |
| `StoreConnectionProbe`       | `UnconnectedStoreConnectionProbeDriver` (fails closed) | a driver over STA-3666's store-account connections |
| `StoreListingSource`         | `UnknownStoreListingSourceDriver` (fails closed) | a driver over the listing data or the store APIs    |
| `SupportDesk`                | `OutboxSupportDeskDriver` (id only; the event carries the request) | the host's support desk           |

Replace a driver with `@Replaces(<Port>)` in the host. Until the connection and listing drivers are bound, the automatic
store checks never pass, so the publishing gate stays shut: it fails closed, never open.

## The publishing gate

```ts
import { requirementsGateOf } from "@stackra/requirements/node";

await runMobileJob({ ...request, requirements: requirementsGateOf(gate) });
```

`PublishingGateService.missing(scopeId, store)` opens an isolation call in the member's scope and answers the required
items of that store not done yet. `requirementsGateOf` adapts it to runway's `MobileRequirementsGate`, so neither
package depends on the other.

## The console page

The page's calls go through `outboundFetch`: `requirementsApiOf({ base, token, timeout })` gives each call `timeout` (a
`Duration`, `OUTBOUND_DEFAULTS.timeout`, 10 seconds, when the host passes none) for the server's response headers, and a
timeout or an unreachable server throws the transport's `request_timed_out` or `upstream_unreachable` (ADR 0260
amendment 2026-12-09).

List the package in the product's root runway, and gen's console bundle calls its `./console` entry:

```yaml
surfaces:
  console:
    shell: stackra/console@0
    packages: ["@stackra/requirements"]
```

`register(shell)` adds `/requirements` and its navigation link, labelled in the page's language. The page loads the
member's checklists and renders `@stackra/ui`'s `RequirementsCenter`. It wires each action to its endpoint (`PUT`,
with the session's bearer token) and reloads after every change. A native host renders `@stackra/ui/native`'s
`RequirementsCenter` with the same callbacks.

## Staff queue and reminders

A requirement joins the staff queue when the member asked support about it, when it has been in progress with no
activity for `stuckAfterDays`, or when it has waited on the store past its typical wait. The queue rows are platform
rows (`requirement_cases`, `tenantId` null), written in a platform isolation call, so a platform staff call sees them
and no member ever does. The daily job records `requirements.requirement.reminder_due.v1` for a member quiet past
`remindAfterDays` (at most once per window); Notify consumes it. A support request records
`requirements.requirement.support_requested.v1`.

## Testing

- Unit tier: `pnpm --filter @stackra/requirements test` (the pure functions, the services over an in-memory harness, the
  actions and queries, the gate and the scoping between two member scopes).
- Integration tier: `pnpm --filter @stackra/requirements test:int` runs the migrations on Postgres and proves, as a
  NOBYPASSRLS role, that scope B reads, changes and deletes none of scope A's rows and that only a platform session
  reads the staff queue.
