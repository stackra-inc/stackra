# @stackra/scope

The Stackra scope tree: the one hierarchy settings, IAM, feature flags and the other configuration consumers resolve
against (ADR 0327). Levels are deployment data, a node sits on an `ltree` path, a request's scope comes from a resolver
chain, and isolation stays in Postgres row-level security.

**Tier:** `tier:lib` (`packages/security/scope`). Entries `.`, `./contracts`, `./node` and `./react`. Depends on
`@stackra/config`, `@stackra/container`, `@stackra/contracts`, `@stackra/database`, `@stackra/entitlements`,
`@stackra/errors`, `@stackra/model` and `@stackra/validation`.

`ScopeRef` (`{ id: PublicId<"scp">; path: string }`) is `@stackra/contracts`'. This package gives it its meaning and
its resolver, and imports it; it never re-exports it.

## What is here

| Entry         | Symbol                                                                             | Use                                                                   |
| ------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `.`           | `ScopeConfig`, `ScopeConfig$`                                                      | the levels in order, the root's path and the level aliases (data)     |
| `.`           | `HeaderScopeResolverDriver`, `ClaimScopeResolverDriver`, `RootScopeResolverDriver` | the steps of the resolver chain                                       |
| `.`           | `GrantScopeResolverDriver`                                                         | the grant step: the caller's one granted scope (STA-3274)             |
| `.`           | `ChainScopeResolverDriver`                                                         | the chain: header, claim, grant, root; `scope_unresolved` when none   |
| `.`           | `MemoryScopeResolverDriver`                                                        | `memory`: the claim, then the root; no header (STA-1308)              |
| `.`           | `MemoryScopeTreeDriver`                                                            | a `ScopeTree` over the list `seed` sets (tests, local runs, a client) |
| `.`           | `ScopeCacheNamespaceDriver`                                                        | `scope`: @stackra/cache keys namespaced by the call's scope id        |
| `.`           | `ActiveScopeService`, `SCOPE_PATH_HEADER`                                          | the client's current scope and the one header that carries it         |
| `.`           | `SCOPE_PATH_CLAIM`                                                                 | the token claim the claim step reads (identity writes it)             |
| `.`           | `childLevelsOf`, `isScopePath`, `isWithinScope`, `scopeLevelLabel`                 | the level rule, the path rule, the grant test, a level's lang key     |
| `.`           | `ScopeUnresolvedError`, `ScopeLevelInvalidError`, `ScopeLabelInvalidError`         | refusals                                                              |
| `.`           | `ScopeMoveInvalidError`                                                            | the refusal of a move under the node itself                           |
| `./contracts` | `ScopeTree`, `ScopeResolver`, `GrantedScopes`                                      | the ports                                                             |
| `./contracts` | `ScopeEntry`, `ScopeLevel`, `ScopeNodeDraft`, `ScopeRequest`                       | types                                                                 |
| `./node`      | `ScopeNode`, `ScopeNodeService`, `ScopeMoved`, `PostgresScopeTreeDriver`           | the node table, adding and moving nodes, the server's `ScopeTree`     |
| `./node`      | `ScopeDepthEntitlement`                                                            | the plan right that bounds the tree's depth (declared only)           |
| `./node`      | `resolveRequestScope`, `RequestScopePorts`                                         | a request's scope: the chain in a session over the caller's grants    |
| `./node`      | `seedScopeRoot`                                                                    | `stackra dev`'s boot: the root node, added when the tree has none     |
| `./node`      | `seedScopeNode`                                                                    | `stackra dev`'s boot: the dev scope's node under the root, added when missing |
| `./react`     | `useScope`                                                                         | the active scope in a component, web and native                       |
| `./native`    | `rememberActiveScope`                                                              | a device app restores its last scope from `prefs` and keeps it        |
| `./testing`   | `scopeRefOf`, `fakeScopeTree`                                                      | stable test refs for a path; a memory tree of paths and ancestors     |

## Levels are data

```ts
// src/overrides/scope/scope.config.ts of a deployment
import { ScopeConfig as BaseScopeConfig } from "@stackra/scope";

export class ScopeConfig extends BaseScopeConfig {
  override levels = [...this.levels, { key: "store", recursive: true }];
  override aliases = { product: "app::scope.brand" };
}
```

The defaults are `platform` then `product`, rooted at `platform`. A node stores its level's key as text, so a level
added here needs no code and no migration. A child takes its parent's level when that level is recursive, else the next
one (`childLevelsOf`). A level that sits under several levels names them in `parents` (a location under a tenant or a
unit: `{ key: "location", recursive: false, parents: ["tenant", "unit"] }`); a level with no `parents` keeps the chain.
Another package contributes its own level the same way, as data in the deployment's configuration. An alias is a lang key; a level without one reads `scope::levels.<key>` from `assets/lang/`.

## Nodes

`scope.scope_nodes` holds `id` (the scope id, `scp_…`), `level`, `scope_path` (`ltree`, unique, GiST-indexed) and
`name`. The path is the tree: ancestors are its prefixes and descendants the paths below it. Row-level security matches
`scope_path` at or below the session's `app.scope_paths`, which `Database.withScope(granted, work)` sets, so a session
reads and writes only inside its granted subtrees. No application code adds a `WHERE` filter.

```ts
const root = await nodes.add({ level: "platform", label: "platform", name: "Platform" });
await nodes.add({
  parent: { id: root.id, path: root.scopePath },
  level: "product",
  label: "acme",
  name: "Acme",
});
```

A label is 1 to 63 of `a-z`, `0-9` and `_`; the root's label is `ScopeConfig.root`.

### Moving a subtree

`nodes.moveSubtree(scope, parent)` moves a node and everything below it under another parent (an organisation that changes
hands, a tenant that leaves a reseller). It keeps every id and label, rewrites the path prefix of the node and its
descendants in one statement, and records `ScopeMoved` (`scope.node.moved.v1`, through the outbox). Every service
with this package runs `RepathOnScopeMovedListener` (`./node`), a queued listener that re-paths the `scope_path` rows
of every model that opts in with the `MovesWithScope` trait (@stackra/model), the service's own and its packages'
alike, in one transaction (`repathAllRecords` of @stackra/database). A model opts in on purpose:

```ts
export class Document extends Model.with(HasPublicId("doc"), MovesWithScope) {
  scopePath!: string; // t.scopePath() in its migration
}
```

A `jsonb` scope or another special case keeps a listener of its own that calls `CrudService.repath`. Run the move in a
scope that reaches both paths (a grant at a common ancestor); the listener runs in the move's scope. A move under the
node itself is `scope_move_invalid`; a level the new parent does not take is `scope_level_invalid` (ADR 0411).

## Resolving a request

Every generated endpoint does this for a signed-in user, agent or service (`servedCallOptions` of
`@stackra/app/server`, STA-3274); a hand-written transport does the same:

```ts
const scope = await resolveRequestScope(
  { actor, header: headers.get(SCOPE_PATH_HEADER) ?? undefined },
  { resolver: container.get(ScopeResolver), granted: container.get(GrantedScopes), tree, database },
);
await pipeline.execute(type, input, { actor, scope });
```

`resolveRequestScope` reads the caller's grants and runs the chain inside `Database.withScope(grants)`, so row-level
security shows each step only the nodes the caller is granted. The grants are first settled against the current tree
(each grant's node read by its id, at its current path), so a moved node's old path never opens a session. It then
checks the answer in code, so the rules hold without row security too: the answer must be the tree's node, sit inside
a grant, sit inside the scope the caller's credential names when it names one, and be the scope the request named when
it named one. The chain asks, in order:

1. `X-Scope-Path`: accepted only when it is a scope path at or below a path the caller holds a grant for
   (`GrantedScopes`). A request that names a scope is served in exactly that scope or refused `scope_unresolved`
   (403), never dropped and served elsewhere, so a stale selection or a revoked grant never writes into the wrong
   scope; every such refusal is the same, so it reveals nothing about which scopes exist (ADR 0327, note of
   2026-12-05). A generated endpoint names the scope a call ran in on its answer, in `Stackra-Scope`.
2. The verified credential's scope: the token's scope path claim, `SCOPE_PATH_CLAIM` (`urn:stackra:scope_path`,
   which identity's `IDENTITY_CLAIMS.scopePath` re-uses) when the transport has it, else the scope id the verified
   actor carries (identity's `actorOf` sets a user's from that same claim).
3. The grant step: the one scope the caller holds grants in, when it holds grants in exactly one and the tree still
   holds that node at the grant's path. A caller with
   several grants and no claim must name one with `X-Scope-Path`.
4. The root at `ScopeConfig.root`, which row-level security shows only to a caller granted the root.

No answer refuses `scope_unresolved` (403), so a call never runs with no scope. A deployment adds a step (tenancy's goes
before the root) with a host override of `ChainScopeResolverDriver` that overrides `steps()`. gen binds `chain` and
IAM's `GrantedScopes` in a service that declares `@stackra/iam` and `@stackra/scope`.

## Cache namespaces

`ScopeCacheNamespaceDriver` is the `scope` driver of @stackra/cache's `CacheNamespace` port: every cache key is put
behind the running call's `scope.id`, so one scope never reads, overwrites or forgets another's entry. A platform call
(no scope) and code outside every call (the `/readyz` probe) use the shared namespace `""`. A member with scopes
selects it in config:

```ts
export class CacheConfig extends BaseCacheConfig {
  override namespace: DriverName<CacheNamespace> = "scope";
}
```

It reads the call's context through @stackra/actions' `ContextStorage`, so it runs where the action pipeline does.

## On a device

```ts
await storage.hydrate();
const stop = rememberActiveScope(container.get(ActiveScopeService), storage.prefs);
```

A stored value that is not a `scp_` id with a valid path is dropped. The server still accepts the header only within the
caller's grants, so a remembered scope widens nothing.

## In a test

```ts
createTestingModule(AppModule)
  .override(ScopeTree, fakeScopeTree(["platform.acme.shop_eu"], ["platform", "product", "store"]))
  .compile();
const acme = scopeRefOf("platform.acme");
```

`MemoryScopeTreeDriver` takes no constructor argument, since gen reads every constructor parameter as an injected
class: `new MemoryScopeTreeDriver().seed(entries)` sets its nodes and returns the tree.

In a `useDrivers("memory")` testing app, `@stackra/scope/testing` (loaded by gen's Vitest setup) points the unseeded
memory tree at the Database's `ScopeNode` rows, so a node added through `ScopeNodeService` is the node `ScopeTree`
reads, by id, by path and along the path. A tree a test seeds or overrides (`fakeScopeTree`) keeps its own list.

## Not here

- Grants and their inheritance: `@stackra/iam` implements `GrantedScopes`.
- Mapping a business record to a node, and row isolation of business tables: the consuming package (tenancy keeps its
  own equality policy, ADR 0239).
- A key-value table of values per scope: each consumer keeps its own typed table keyed by `scope_id` (ADR 0327 d9).
- Enforcing the depth plan: `ScopeDepthEntitlement` is declared; the check at node creation is planned (ADR 0240).
- The scope on the action context and the audited switch into another scope (ADR 0327 d6): they need a field on
  `@stackra/actions`' call context first.
