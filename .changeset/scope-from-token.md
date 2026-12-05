---
"@stackra/scope": minor
"@stackra/app": minor
"@stackra/gen": minor
"@stackra/tenancy": patch
---

**A served call now takes its scope from the verified caller (STA-3274).** Before, no generated endpoint asked the scope resolver chain, so a signed-in tenant user's call ran with no granted path, IAM could not see the caller's own node, and every tenant-scoped call was refused 403. A platform caller with no tenant was not affected.

- **Every served call resolves the scope.** `serveGuardedCall` and `serveTypedCall` (`@stackra/app/server`) run the scope step for a signed-in user, agent or service of an action or a query, for every caller, generated or hand-written, and pass the answer to the call as `scope`, so `CallIsolation` opens the call's session on that scope and IAM checks the permission there. A raw controller takes none.
- **One shared resolution for every transport.** `resolveCallerScope(container, actor, requested?)` (`@stackra/app/server`) is the one function every server transport asks: the serve functions through `servedCallOptions`, and a transport that is not a plain request (a socket's caller, a realtime subscribe token, an MCP gateway's or an AI run's tool call) directly, with the scope path its client asked for. It refuses the same way everywhere.
- **Inside the caller's grants, and inside its own scope, checked in code.** `resolveRequestScope` (`@stackra/scope/node`) runs the chain inside `Database.withScope` over the caller's granted scopes, so row security shows every step only nodes the caller is granted; then it checks the answer itself: it must sit inside a grant (so the root, a claim or a header outside every grant is refused even with no database or on a connection that bypasses row security), and inside the scope the caller's credential names (so a tenant's member never acts in another tenant, even with a platform-level grant). `X-Scope-Path` still counts only inside a grant. The grant step answers a grant only where the tree still holds its node at that path.
- **The chain:** the header; the verified credential's scope (the token's scope path claim, else the actor's verified scope id); a new grant step, `GrantScopeResolverDriver` (the caller's one granted scope, when it holds grants in exactly one); the root, when granted.
- **Fail closed.** No answer is `scope_unresolved` (403) with its error envelope, never a call with no scope. A caller with grants in several scopes and no scope claim sends `X-Scope-Path`.
- **Unchanged:** anonymous visitors and API keys, and services that do not declare both `@stackra/iam` and `@stackra/scope`.
- **gen** binds `ScopeResolver` to `chain` and `GrantedScopes` to IAM's driver in a service that declares `@stackra/iam` and `@stackra/scope`.

### Breaking

- **`ChainScopeResolverDriver`'s constructor changed** from the four step drivers to the ports its steps read, `(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig)`; it builds the header, claim, grant and root steps itself (the container resolves a driver only as its port's binding, so a chain of injected step drivers could not be wired). To upgrade a host override (`src/overrides/@stackra/scope/core/drivers/chain-scope-resolver.driver.ts`):
  1. Change its constructor to `constructor(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig)` and call `super(tree, granted, config)`.
  2. Build each extra step from those ports instead of taking it as a parameter, for tenancy `this.tenant = new TenantScopeResolverDriver(tree)`.
  3. Check `steps()`: `super.steps()` now has **four** entries, header, claim, grant, root (it had three). An override that inserts by position from the end (`[...steps.slice(0, -1), this.tenant, ...steps.slice(-1)]`) still places its step before the root; one that reads fixed indexes (`const [header, claim, root] = super.steps()`) now gets the grant step as `root`, so destructure four (`const [header, claim, grant, root]`) or insert from the end.
  4. Decide whether you still need tenancy's step. The claim step now answers the verified actor's own scope id (`actingScopeId`) at any level, so `TenantScopeResolverDriver` gives the same answer later in the chain and is redundant for a user, agent or service with a tenant. Remove the override unless your claim step differs (a host override of `ClaimScopeResolverDriver`), and keep it only for that case.
  5. Run `stackra gen`, so the member's wiring and manifest take the new constructor.
- **`GuardedCallOptions` and `TypedCallOptions` require `container`** (the call's request container, `Pick<Container, "get" | "has">`), and `execute` now receives `ServedCallOptions` (`KeyCallOptions` with every field optional, plus `scope`) as its last argument (`TypedCallOptions.execute(actor, call)`). Generated code is rewritten by `stackra gen`; a hand-written caller passes its container and spreads the served options into the pipeline call: `execute: (input, actor, request, call) => pipeline.execute(X, input, { actor, ...requestCallOptions(request), ...call })`.
- `@stackra/app` now depends on `@stackra/scope` and `@stackra/database` at run time (both already came with `@stackra/identity`).
