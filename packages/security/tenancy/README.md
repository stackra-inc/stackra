# @stackra/tenancy

Stackra tenancy: tenant isolation in Postgres, the tenant level of the scope tree, and the client's tenant switcher
(ADR 0239, 0327 d8). It is the one package where the word "tenant" is declared (ADR 0323, R-59); every other package
speaks of a `ScopeRef` or uses the names exported here.

**Tier:** `tier:lib` (`packages/security/tenancy`). Entries `.`, `./node`, `./react` and `./testing`. Depends on
`@stackra/container`, `@stackra/contracts`, `@stackra/database`, `@stackra/errors`, `@stackra/model`,
`@stackra/scheduler` (its `./contracts` only, for the `CronScopes` port) and `@stackra/scope`.

A tenant is the scope node at the tenant level, and its tenant id is that node's public id (`scp_…`). The scope tree is
`@stackra/scope`'s; tenancy adds its level as data and keeps row isolation.

## What is here

| Entry       | Symbol                                                                             | Use                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`         | `TenantSwitcher`                                                                   | the client's memberships, active tenant and switch                                                                                                      |
| `.`         | `TenancyScopes`, `TENANT_SCOPE_LEVEL`                                              | the tenant level's code and the level a deployment adds to `ScopeConfig`                                                                                |
| `.`         | `TENANT_SCOPE_ALIAS`                                                               | the level's lang key (`tenancy::levels.tenant`)                                                                                                         |
| `.`         | `TenantScopeResolverDriver`                                                        | the tenancy step of the scope resolver chain                                                                                                            |
| `.`         | `TenancyCronScopesDriver`                                                          | the scheduler's `CronScopes`: a per-scope cron runs for every tenant                                                                                    |
| `.`         | `isTenantId`                                                                       | whether a string is a tenant id                                                                                                                         |
| `.`         | `TenantRequiredError`, `TenantMembershipMissingError`                              | refusals                                                                                                                                                |
| `.`         | `TenantEnvironment`, `SandboxTenantService`                                        | live or sandbox; register, list, retire a live tenant's sandboxes                                                                                       |
| `.`         | `SandboxTenants`, `MemorySandboxTenantsDriver`                                     | the sandbox store port and its memory driver                                                                                                            |
| `.`         | `TenantShareService`, `ShareStatus`, `RevokedCopy`                                 | consented cross-tenant shares: propose, accept, revoke, flow, release                                                                                   |
| `.`         | `TenantShares`, `TransferCheck`, `MemoryTenantSharesDriver`                        | the share store, the cross-region transfer rules, the memory store                                                                                      |
| `.`         | `revocationPlan`                                                                   | keep (severed) or delete each received copy on revocation                                                                                               |
| `.`         | `TenantTokenService`, `TenantTokens`, `MemoryTenantTokensDriver`                   | anonymous tenant resolution by token (an iCal feed, a public link)                                                                                      |
| `.`         | `TenantBillingContacts`, `MemoryTenantBillingContactsDriver`                       | who a tenant's billing messages go to                                                                                                                   |
| `.`         | `TenantPlacement`, `Placement`, `MemoryTenantPlacementDriver`                      | the placement map: a tenant's `region` and `cell`                                                                                                       |
| `.`         | `RegionGuardDriver`, `RegionMismatchError`, `tenantOf`                             | refuse a call whose tenant lives in another region; a scope's tenant                                                                                    |
| `.`         | `TenantStanding`, `TenantStandingState`, `MemoryTenantStandingDriver`              | where a tenant stands: `active`, `suspended` or `closed`                                                                                                |
| `.`         | `TenantStandingCheckDriver`, `TenantStandingConfig`, `StandingBlock`               | refuse what a suspended or closed tenant's standing blocks (`tenant_suspended`, `tenant_closed`)                                                        |
| `.`         | `TenantPlacementConnectionResolverDriver`                                          | `@stackra/database`'s `ConnectionResolver` from the tenant's cell                                                                                       |
| `./node`    | `BelongsToTenant`                                                                  | the trait of a tenant-owned model (`tenantId`)                                                                                                          |
| `./node`    | `BelongsToTenantOrPlatform`                                                        | the nullable form: `tenantId` or `null` for a platform row                                                                                              |
| `./node`    | `BelongsToTenantMacro`                                                             | `t.belongsToTenant()`: the column and the equality policy                                                                                               |
| `./node`    | `TenantIsolationService`                                                           | `withTenant(actor, work)`: `app.tenant_id` for one unit of work                                                                                         |
| `./node`    | `CallIsolationDriver`                                                              | `CallIsolation` (`@stackra/actions`): scope and tenant settings, one transaction, for every call and background unit                                    |
| `./node`    | `TenantRequiredSubscriber`                                                         | ORM subscriber: a tenant-owned row written with no tenant is `tenant_required` (412), never a 500                                                       |
| `./node`    | `seedDevTenant`                                                                    | `stackra dev`'s boot: the dev tenant under the scope root, the scope the dev token acts in                                                              |
| `.`         | `TenantKeysConfig`, `MemoryTenantDataKeyStoreDriver`                               | the tenant data key settings (`tenancy.tenant_keys`) and the in-process key store                                                                       |
| `.`         | `importTenantRootKeys`, `wrapTenantDataKey`, `unwrapTenantDataKey`, `wrappedByOf`  | the `secret` driver's Web Crypto key wrapping, for tools and tests                                                                                      |
| `./contracts` | `TenantDataKeyStore`, `DataKeyWrap`                                              | where each tenant's wrapped data keys and their re-wraps live                                                                                           |
| `./node`    | `KmsKeyProviderDriver`, `SecretKeyProviderDriver`, `EphemeralKeyProviderDriver`    | `KeyProvider` drivers: AWS KMS (engine), a Secrets Store root key (engine and Cloudflare Workers), in process (dev and tests)                           |
| `./node`    | `PostgresTenantDataKeyStoreDriver`                                                 | the wrapped keys in `tenancy.tenant_data_keys` and their re-wraps in `tenancy.tenant_data_key_wraps`; runs on Workers too                               |
| `.`         | `TenantStoresConfig`, `TenantStoresConfig$`, `TenantStoresOptions`                | the tenant store drivers (`tenancy.tenant_stores`); `memory` is refused outside dev and test                                                            |
| `.`         | `TenantMembersConfig`, `TenantMembersConfig$`, `TenantMembersOptions`             | the member rules (`tenancy.tenant_members`): owner role, outside-member roles, invitation days                                                          |
| `./node`    | `PostgresTenantDirectoryDriver`, `Tenant`, `TenantRegistryService`                 | the `postgres` directory: `tenancy.tenants`, each with its scope node                                                                                   |
| `./node`    | `PostgresTenantMembersDriver`, `Membership`, `Invitation`, `MembershipService`, `InvitationService` | the server's `postgres` members store: `tenancy.memberships` and `tenancy.invitations`                                                     |
| `./node`    | `PostgresTenantProfileDriver`, `Profile`, `ProfileService`                         | the server's `postgres` profile store: `tenancy.profiles`                                                                                               |
| `./node`    | `PostgresTenantTokensDriver`, `IssuedToken`, `IssuedTokenService`                  | the `postgres` token store: `tenancy.issued_tokens`, looked up anonymously through `tenancy.find_tenant_token`                                           |
| `./node`    | `PostgresTenantPlacementDriver`, `PlacedTenant`, `PlacedTenantService`             | the `postgres` placement map: `tenancy.placed_tenants`; `place` at sign-up, `moveCell` later                                                            |
| `./node`    | `PostgresTenantSharesDriver`, `ShareParty`, `SharePartyService`                    | the `postgres` share store: `tenancy.share_parties`, one copy per party                                                                                 |
| `./react`   | `useTenant`, `useTenantSwitcher`                                                   | the active membership; the memberships and the switch                                                                                                   |
| `./react`   | `TenantMembership`                                                                 | one membership: tenant id, path, name, roles                                                                                                            |
| `./testing` | `fakeTenantId`, `tenantActor`, `runAsTenant`, `asTenant`, `tenantIsolationOptions` | a fresh tenant id, a tenant user, a tenant call (and its setup transactions' tenant setting), a tenant call through the real isolation, the tenant options of `assertRowSecurity` |

## Sandbox tenants

A sandbox is a tenant of its own, linked to the live tenant it promotes to (ADR 0280). `SandboxTenantService` registers
the link (never from another sandbox), lists the sandboxes in use, answers `environmentOf` for the environment banner
and retires one. How many sandboxes a plan allows is a limit entitlement on the creating action; promotion copies
configuration and never keys, in the OS tenancy and settings services. A membership may carry `environment`.

## Cross-tenant shares

A share joins one record of tenant A to one of tenant B; one proposes, the other accepts, either revokes (ADR 0343).
Items travel as copies in the receiver's own tables. Inside one region, `flows(share, kind)` says whether an update may
travel by events; across regions the sender releases each item and `TransferCheck` (the legal entity's transfer rules,
market-pack data) must allow it. On revocation `revocationPlan` keeps or deletes each copy by the share's terms and
never deletes a held copy.

## Production stores

Every tenancy port ships a `memory` driver for dev and tests. A deployed environment keeps its data in Postgres
(ADR 0541). `TenantStoresConfig` (`tenancy.tenant_stores`) picks the driver per port:

| Field       | Port              | `postgres` tables                                 |
| ----------- | ----------------- | ------------------------------------------------- |
| `directory` | `TenantDirectory` | `tenancy.tenants` (and the tenant's scope node)   |
| `members`   | `TenantMembers`   | `tenancy.memberships`, `tenancy.invitations`      |
| `profile`   | `TenantProfile`   | `tenancy.profiles`                                |
| `tokens`    | `TenantTokens`    | `tenancy.issued_tokens`                           |
| `placement` | `TenantPlacement` | `tenancy.placed_tenants`                          |
| `shares`    | `TenantShares`    | `tenancy.share_parties`                           |

When `STACKRA_ENVIRONMENT` is `preview`, `staging` or `production`, a `memory` field fails boot with a message that
names the field. Set the drivers in runway:

```yaml
config:
  tenancy.tenant_stores:
    directory: postgres
    members: postgres
    profile: postgres
    tokens: postgres
    placement: postgres
    shares: postgres
```

`tenancy.tenants` and `tenancy.placed_tenants` are platform tables under row security on `scope_path`: an operator
granted at the root sees every row, a tenant session its own, and a session with no granted path none. The members,
profile, token and share tables are tenant-owned under the forced `tenant_id` policy, and their drivers refuse to run
outside a tenant's call (`tenant_required`) or for another tenant (`tenant_scope_mismatch`).

- An anonymous link or feed resolves its token before any tenant is set, through the system function
  `tenancy.find_tenant_token`: it answers one hash's tenant and purpose, never a list. The app's database role needs
  `EXECUTE` on it.
- A placement is written once, at sign-up (`PlacedTenantService.place`); its region is fixed, and `moveCell` moves the
  cell only.
- A share has two tenants, so each keeps its own copy. `PostgresTenantSharesDriver` locks the proposer's copy, then
  the receiver's, and writes both, each in its own tenant's isolation. Only the proposer creates a share, only the
  receiver accepts or declines it, a party revokes it in its own name only, and the terms fixed at proposal never
  change. Each move is judged against the locked copy, so a stale one is refused.

The sandbox tenant and billing contact stores are still memory only. Each joins `TenantStoresConfig` when its
`postgres` driver lands.

## Two layers of isolation

The database layer: every tenant-owned table is created with `t.belongsToTenant()`.

```ts
schema.create("orders", (t: Blueprint) => {
  t.hasPublicId("ord");
  t.belongsToTenant(); // tenant_id varchar(33) not null, idx_orders_tenant_id, ENABLE + FORCE + pol_orders_tenant_id
  t.timestamps();
});
```

The policy is equality only (ADR 0239): `tenant_id = current_setting('app.tenant_id')`. An unset or `''` setting
matches no row, so a forgotten `withTenant` returns zero rows. A table takes this one policy. Making an existing table
tenant-owned is a backfill migration with its own expand and contract steps (rule `tenancy`, point 5); the compiler
refuses the bare call on `schema.table`.

The application layer: every call on a tenant-owned table runs inside `withTenant`, with the tenant of the verified
caller, never one from a body, a query or a client header.

```ts
await database.withScope(scope, () =>
  tenancy.withTenant(actor, () => pipeline.execute(type, input, { actor })),
);
```

You do not call it yourself for an action or a query: the pipeline runs every call, and the queue worker, outbox relay,
inbox and workflow runner every unit, through `CallIsolation` (ADR 0495), whose `CallIsolationDriver` here does
`database.withScope(scope, () => tenancy.withTenant(actor, work))` in one transaction, read-only for a query. A unit stored
with no actor runs as a platform call (`''`, no tenant row). A `job` or `system` actor that runs in a scope takes the
tenant of that scope, which the platform wrote (a branch resolves to its parent tenant; ADR 0495, note of 2026-11-01), so
a job pushed with `{ scope }` and no origin reads its tenant's rows; a scope the `ScopeTree` does not show is refused
(`tenant_scope_unresolved`). Any other actor stays in its own tenant, and a scope of another tenant is refused
(`tenant_scope_mismatch`); neither tenant is ever picked for it. A user with a tenant is refused the same way in a
scope above every tenant or one the tree does not show, such as its own id with the path `platform`, and so is an agent
or a service with a tenant (its own, or else that of the user it acts for); a platform user, agent or service stays a
platform call. An agent or a service with no tenant of its own runs in the tenant of the user it acts for:
`withTenant` sets `app.tenant_id` to it. One whose own tenant differs from that user's is refused (ADR 0209,
amendment of 2026-11-07, condition 3). These tenants are compared through the scope tree: a user whose token was
issued for a branch claims that branch's tenant, so branch staff work directly and through a service or an agent of
their tenant, and `withTenant` gets the tenant, never the branch id. A claimed scope the tree does not show, or one
above every tenant, is refused (`tenant_scope_mismatch`), and a tree read that fails fails the call. Every `app.*` setting is `set_config(..., true)`, so it ends
with the transaction; `pnpm validate` refuses a session-level one.

`withTenant` opens a transaction (a savepoint inside one) and sets `app.tenant_id` to `actor.scopeId`, or `''` for a
platform call. A model with `BelongsToTenant` takes that tenant when a row is created; outside a tenant call the field
stays unset and Postgres refuses the insert. A model with the trait lists `tenantId` in its `[OptionalProps]`, so
`CrudService.insert` may leave it out.

```ts
export class Order extends Model.with(HasPublicId("ord"), BelongsToTenant, Timestamps) {}
```

## Subtree isolation: `BelongsToScope` and `TenantWide`

The tenant policy isolates tenants from each other. Inside a tenant, a call acting at a branch (a store, a clinic, a
team) must see only that branch and the nodes below it. A model whose rows belong to one branch takes
`BelongsToScope`, and its migration `t.belongsToScope()` (ADR 0239, amendment of 2026-12-09, STA-3980):

```ts
export class Shift extends Model.with(HasPublicId("shf"), BelongsToTenant, BelongsToScope) {
  [OptionalProps]?: "tenantId" | "scopePath";
}

schema.create("shifts", (t: Blueprint) => {
  t.hasPublicId("shf");
  t.belongsToTenant();
  t.belongsToScope(); // scope_path ltree not null, GiST index, default app.scope_path, restrictive policy
});
```

- `scope_path` defaults to the call's scope (`app.scope_path`), so a create need not set it.
- The restrictive policy `pol_<table>_scope_path` narrows the tenant policy to the rows at or below the call's granted
  paths (`app.scope_paths`, which `CallIsolationDriver` sets through `Database.withScope`). A call with no scope is not
  narrowed. A path outside the granted subtree fails the policy's `WITH CHECK`.
- An existing table takes `t.belongsToScope({ expand: true })`, a backfill of `scope_path`, then
  `t.belongsToScope({ contract: true, safeNotNull: true })`.
- Add `MovesWithScope` when the rows must follow a node that moves (ADR 0411).

A tenant-owned model whose rows belong to the whole tenant (its settings, a catalogue every store sells) takes the
marker `TenantWide` instead. Choosing it is a reviewed line in the model, never a default.

The generated isolation test (`.stackra/tests/tenant-isolation.int.test.ts`) gets a subtree case for a service with a
`BelongsToScope` model: `assertSubtreeIsolation(postgres.database, [tables])` from `@stackra/tenancy/testing` fails a
table that does not force row-level security or lacks the restrictive policy.

## Platform rows: the nullable form

A table whose rows belong to a tenant or to the platform (an inbound message on a platform account) takes
`t.belongsToTenant({ nullable: true })` and its model `BelongsToTenantOrPlatform`. A NULL `tenant_id` is the platform's.
The policy is `tenant_id IS NOT DISTINCT FROM nullif(current_setting('app.tenant_id'), '')`: a platform call
(`withTenant` with no tenant) reads and writes only the NULL rows, a tenant call only its own. The macro compiles it
through @stackra/database's `equalsOrUnset` policy match (STA-1300).

## An existing table: the expand form

A table that already has rows and its own policy (the scope-path tables) becomes tenant-owned in two releases. The
expand step, `t.belongsToTenant({ expand: true })` in `schema.table(...)`, adds a nullable, indexed `tenant_id` that
every insert fills from `app.tenant_id` (a column default), and no policy: a second permissive policy would OR with the
table's own and widen it. Older rows stay null until a backfill job sets them. The contract step then makes the column
NOT NULL and the tenant equality the one permissive policy, any other policy restrictive (ADR 0347 decision 1):

```typescript
schema.refuseNulls("tenant_id", ["custom_fields"], "Backfill tenant_id in this environment first.");
schema.table("custom_fields", (t: Blueprint) => {
  t.dropRowLevelSecurity("scope_path", { setting: "app.scope_paths", match: "ancestor" });
  t.belongsToTenant({ contract: true }); // SET NOT NULL and pol_custom_fields_tenant_id
  t.rowLevelSecurity("scope_path", { setting: "app.scope_paths", match: "ancestor", restrictive: true });
});
```

`schema.refuseNulls` refuses the migration before any change while a row still has no tenant, naming each table's
count, so an environment with expand-step rows runs the backfill first.

## Tenant tokens

An anonymous call (an iCal feed, a public link) has no credential to carry a tenant, and the record it opens sits in a
tenant-owned table it cannot read before the tenant is known. `TenantTokenService.issue(tenantId, purpose)` returns an
opaque `ttk_…` token; only its SHA-256 is kept in `TenantTokens` (the OS tenancy service's platform table).
`resolve(token, purpose)` answers the tenant for that purpose only, or `undefined` for a malformed, unknown, revoked or
other-purpose token; the caller then runs `withTenant` with that tenant on the anonymous actor and reads its own record.

```ts
const tenantId = await tokens.resolve(presented, "calendar.feed");
if (tenantId === undefined) throw new NotFoundError();
await tenancy.withTenant({ ...anonymous, scopeId: tenantId }, () => feeds.render(presented));
```

## Billing contacts

`TenantBillingContacts.of(tenantId)` answers who a tenant's billing messages go to: members by `principalId`, outside
addresses by `email`. The OS tenancy service implements it; notifications and billing read it instead of a delivery
setting of their own.

## The tenant level

The scope package ships `platform` and `product`. A deployment adds the tenant level, recursive so a child tenant (an
organisation's member) sits under its parent, in its `ScopeConfig` override:

```ts
// src/config/scope.config.ts of a deployment
import { ScopeConfig as BaseScopeConfig } from "@stackra/scope";
import { TENANT_SCOPE_ALIAS, TENANT_SCOPE_LEVEL, TenancyScopes } from "@stackra/tenancy";

export class ScopeConfig extends BaseScopeConfig {
  override levels = [...this.levels, TENANT_SCOPE_LEVEL];
  override aliases = { ...this.aliases, [TenancyScopes.Tenant]: TENANT_SCOPE_ALIAS };
}
```

An organisation keeps the tenant level and takes its own alias (`app::scope.organisation`).

## The resolver step

`TenantScopeResolverDriver` answers the node of `actor.scopeId` when that node is at the tenant level. A host places it
after the header, the claim and the grant step and before the root (ADR 0327 d7 and its amendment of 2026-12-05) by
overriding the scope package's chain. The claim step already answers the verified actor's scope id at any level, so the
override matters only to a host whose own claim step is different:

```ts
// src/overrides/@stackra/scope/core/drivers/chain-scope-resolver.driver.ts
export class ChainScopeResolverDriver extends BaseChainScopeResolverDriver {
  private readonly tenant: TenantScopeResolverDriver;

  constructor(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig) {
    super(tree, granted, config);
    this.tenant = new TenantScopeResolverDriver(tree);
  }

  protected override steps(): readonly ScopeResolver[] {
    const steps = super.steps();
    return [...steps.slice(0, -1), this.tenant, ...steps.slice(-1)];
  }
}
```

## Per-tenant crons

Bind `TenancyCronScopesDriver` as `@stackra/scheduler`'s `CronScopes` and an action with
`job: { cron: { perScope: true } }` runs once per tick in every tenant: the driver lists every tenant-level node below
`ScopeConfig.root` (child tenants included) through the `ScopeTree`. The tree's row-level security applies, so the
scheduler reads it from the root's session.

## The switcher

The identity package hands the session's memberships to `TenantSwitcher.setMemberships`. The switcher keeps the active
tenant while it is still a membership, else takes the first. `switchTo(tenantId)` makes the tenant active and its node
the active scope (`ActiveScopeService`), so the generated client sends its path as `X-Scope-Path`; the server drops a
path outside the caller's grants. An app's own rule (wait for queued writes, remember the choice per user) wraps it.

```tsx
const current = useTenant({ optional: true });
const { memberships, switchTo } = useTenantSwitcher();
```

`useTenant()` without `optional` refuses `tenant_required` while no tenant is active.

## Placement and the region guard

Every tenant has a `region` (the runway region key chosen at sign-up, ADR 0353 d1) and a `cell` (a connection-set
name, `primary` until cells exist). The OS tenancy service keeps them on the tenant row and answers them through the
`TenantPlacement` port; `MemoryTenantPlacementDriver` serves tests (stackra-310).

`RegionGuardDriver` binds the pipeline's `TenancyCheck`, so it runs first for every request and job: it finds the
call's tenant (`tenantOf`: the scope itself or its nearest tenant ancestor) and refuses `region_mismatch`
(`RegionMismatchError`, 412, with the tenant's region key) when the placement is not this deployment's
`DatabaseConfig.region`, after the standing check below. Platform calls pass. A tenant with no placement or a
deployment with no region key throws: the guard never passes what it cannot check.

## Tenant standing: suspended and closed tenants

A tenant stands `active`, `suspended` (held, for example for an unpaid bill, and reinstated later) or `closed`
(cancelled, its data kept until its purge). The owner of tenant state answers it through the `TenantStanding` port;
`MemoryTenantStandingDriver` serves tests and knows every tenant it was not told about as `active`.

The tenancy step checks the standing first, for every request and job (`checkTenantStanding`). It finds the call's
tenant (from the call's scope, else the scope the actor claims, so a branch answers for its tenant) and refuses what
`TenantStandingConfig` says that standing blocks:

| Setting       | Default      | Meaning                                                                                    |
| ------------- | ------------ | ------------------------------------------------------------------------------------------ |
| `suspended`   | `actions`    | a suspended tenant's actions are refused `tenant_suspended`; its reads and exports still run |
| `closed`      | `everything` | every call of a closed tenant is refused `tenant_closed`                                   |
| `exemptAreas` | `platform`   | the API areas left alone, so an operator can still act for a held tenant                   |

Each value is configuration (`nothing`, `actions` or `everything`), so a deployment changes what a standing blocks
without a code change. Both refusals are `FailedPrecondition` (412) and carry no detail.

Gen binds the `TenancyCheck` where tenancy isolates a service's calls and a real source is bound: `RegionGuardDriver`
(the standing check, then the region) over a placement map other than the memory one, else `TenantStandingCheckDriver`
(the standing check alone) over a `TenantStanding` driver other than the memory one, such as the one the owner of tenant
state ships. Over only the memory drivers no tenancy step is bound: the region guard would fail closed on every unplaced
tenant, and the memory standing refuses no one.

`TenantPlacementConnectionResolverDriver` answers `@stackra/database`'s `ConnectionResolver` with the tenant's cell, so
"a later cell is data plus a picker" (ADR 0186): the routing `Database` driver and move-tenant are stackra-322.

## Custom hostnames (Cloudflare for SaaS, STA-3549)

A scope can serve on its own domain (ADR 0276). The `CustomHostnames` port is the lifecycle at the provider:
`create({ hostname, scopeId })` makes the hostname with a TXT-validated DV certificate and the scope id in its custom
metadata, `get(id)` reads it back (its `CustomHostnameState` and the TXT records still to add: the ownership proof and
the certificate validation), and `remove(id)` deletes it. `CustomHostnamesConfig` (`tenancy.custom_hostnames`) picks
the driver: `memory` by default (tests and local runs, `settle(id, state)` moves a hostname), or `cloudflare`, which
calls Cloudflare's API with `fetch` (so it runs on Node and on Workers) on the configured SaaS `zoneId` with the
`TENANCY_CLOUDFLARE_API_TOKEN` secret. Creating a name Cloudflare already holds answers the same scope's hostname or
refuses another's (`CustomHostnameTakenError`); an outage is `CustomHostnamesUnavailableError` (retryable).

`PollCustomHostnameQuery` (`tenancy.custom_hostname.poll@1`, a read) reads one hostname and answers its state and records;
the domains screen calls it until the hostname is `active`, and a host's scheduled check calls it per pending hostname.
In a tenant's call it answers only that tenant's hostnames (another's is `NotFoundError`). The pure helpers
`customHostnameRequest` and `customHostnameState` moved here from @stackra/infra-cloudflare, which keeps the SaaS zone
and its fallback origin. The hostname registry, the CNAME check (`pending_dns`) and removal (`removed`) stay the
tenancy service's.

## Tenant data keys

A model with encrypted fields seals them under its tenant's data key, which a `KeyProvider` serves
(ADR 0188 decision 2 and its amendments of 2026-11-09 and 2026-12-08). One driver instance serves every tenant: it reads the call's tenant (`withTenant`), lists the tenant's
wrapped keys from `TenantDataKeyStore`, mints `k1` on the first seal and opens older keys by id. `TenantKeysConfig`
(`tenancy.tenant_keys`) picks the drivers:

| `driver`    | Wraps the data keys with                                                     | Runs on                    |
| ----------- | ---------------------------------------------------------------------------- | -------------------------- |
| `ephemeral` | nothing: random keys in process, lost on restart (the default)               | dev and tests              |
| `kms`       | the region's AWS KMS key (`kmsKeyId`), through the bound `KmsClient`         | the engine                 |
| `secret`    | a root key read by name from the bound `SecretStore` (`rootKeysSecret`)      | the engine and Workers     |

`store` is `memory` (dev and tests) or `postgres` (production: `tenancy.tenant_data_keys`, append-only, row-level
security on `tenant_id`).

### The `secret` driver

The root key secret, `STACKRA_TENANT_ROOT_KEYS` by default, lists one or more versions,
`r<version>:<32 random bytes, base64url>`, separated by commas: `r2:…,r1:…`. The highest version is current. On
Cloudflare Workers it lives in the Secrets Store (`targets.cloudflare-workers.members.<member>.service.secretsStore`);
on the engine it is a runtime secret like any other. The driver reads it when it is built, so an unset or malformed
secret fails the first resolve with an error naming the secret, never a value; the whole value is checked then, not
only whether it is set.

Each data key is wrapped with Web Crypto: AES-256-GCM key wrapping, a fresh 96-bit nonce, and the tenant, the key id
and the root version as additional data, so a wrapped key copied to another tenant does not unwrap. Nothing an isolate
needs is kept beyond a bounded cache, so any Worker isolate opens what another sealed.

```ts
// runway: config.tenancy.tenant_keys: { driver: secret, store: postgres }
await tenancy.withTenant(actor, () => cipher.seal(card, "billing.card.number")); // k1, minted and wrapped by r1
```

Rotation:

1. A data key: `rotate()` mints the tenant's next key; older keys keep opening their data.
2. The root key: add the next version to the secret (`r2:…,r1:…`) and deploy. Once every isolate runs the new value,
   run `rewrap()` once per tenant (inside `withTenant`): each key with no `r2` wrapping that opens is wrapped again by
   `r2`, checked, and appended to `tenancy.tenant_data_key_wraps`; the key rows are never changed. Run it again just
   before removal, and remove `r1` from the secret only when `pending()` answers `0` for every tenant.

A root rotation retires a version; it does not revoke one, because the first wrapping of every key stays in the
append-only table and in backups. After a leak, `rotate()` every tenant and reseal its fields as well.

The `secret` driver reads only its own `sk1` wrappings and `kms` only KMS ones: every target that shares a database
selects the same driver. A platform job for the sweep and a `kms`-to-`secret` migration are follow-up work.

A product's own `TenantDataKeyStore` driver keeps working: `wrapsOf` and `addWrap` have defaults (no re-wraps), and
such a store keeps the older root version until it can hold re-wraps.

## Testing

```ts
const switcher = new TenantSwitcher(new ActiveScopeService());
switcher.setMemberships([membership]);
```

`withTenant` needs a `Database`; a unit test fakes `transaction` and `em().execute`. `@stackra/tenancy/testing` gives
a fresh tenant id, a tenant user and a tenant call without a database:

```ts
import { fakeTenantId, runAsTenant, tenantActor } from "@stackra/tenancy/testing";

const tenantId = fakeTenantId();
const ticket = runAsTenant(tenantId, () => new Ticket()); // ticket.tenantId === tenantId
await tenancy.withTenant(tenantActor(tenantId), work);
```

On a connected database, `runAsTenant` also sets `app.tenant_id` transaction-locally in every transaction that starts
inside it (a factory's flush, a `database.transaction`), so a test's setup rows pass the tenant policy even as a role
without `BYPASSRLS`. A read outside any transaction sees no tenant row, and it sets no scope setting. It still proves
nothing about isolation; an isolation test calls `asTenant`, which runs the real isolation on the current database.

### Booting a module on real Postgres

An integration test (`*.int.test.ts`, `pnpm --filter <package> test:int`, Docker) boots the module on a Testcontainers
Postgres and runs as a tenant without writing `set_config` itself:

```ts
import { compileMigration } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { asTenant, fakeTenantId } from "@stackra/tenancy/testing";

const postgres = usePostgres({
  entities: [],
  migrations: [
    compileMigration(CreateOrdersMigration, { schema: "orders", macros: [BelongsToTenantMacro] }),
  ],
});

const tenantId = fakeTenantId();
// createTestingModule(OrdersModule).compile() boots the services on postgres.database; then:
const orders = await asTenant(tenantId, () => service.list()); // only this tenant's rows
```

The container's user is a superuser, which row-level security never restricts, so a test that proves a policy starts
its unit of work with `set local role <role>` for a role with `NOLOGIN NOBYPASSRLS` that does not own the table, as
`assertRowSecurity` does; `src/node/drivers/__tests__/call-isolation.driver.int.test.ts` is the worked example,
through `asTenant` and through the action pipeline.
