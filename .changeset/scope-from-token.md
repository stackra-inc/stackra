---
"@stackra/scope": minor
"@stackra/app": minor
"@stackra/gen": minor
"@stackra/tenancy": patch
---

**A served call now takes its scope from the verified caller (STA-3274).** Before, no generated endpoint asked the scope resolver chain, so a signed-in tenant user's call ran with no granted path, IAM could not see the caller's own node, and every tenant-scoped call was refused 403. A platform caller with no tenant was not affected.

- **The endpoint resolves the scope.** Every generated endpoint, raw and typed, runs `servedCallOptions` (`@stackra/app/server`) for a signed-in user, agent or service and passes the answer to the action pipeline as `scope`, so `CallIsolation` opens the call's session on that scope and IAM checks the permission there.
- **Inside the caller's grants.** `resolveRequestScope` (`@stackra/scope/node`) runs the chain inside `Database.withScope` over the caller's granted scopes, so row security shows every step only nodes the caller is granted. `X-Scope-Path` still counts only inside a grant.
- **The chain:** the header; the verified credential's scope (the token's scope path claim, else the actor's verified scope id); a new grant step, `GrantScopeResolverDriver` (the caller's one granted scope, when it holds grants in exactly one); the root, when granted.
- **Fail closed.** No answer is `scope_unresolved` (403) with its error envelope, never a call with no scope. A caller with grants in several scopes and no scope claim sends `X-Scope-Path`.
- **Unchanged:** anonymous visitors and API keys, and services that do not declare both `@stackra/iam` and `@stackra/scope`.
- **gen** binds `ScopeResolver` to `chain` and `GrantedScopes` to IAM's driver in a service that declares `@stackra/iam` and `@stackra/scope`.

### Breaking

- `ChainScopeResolverDriver`'s constructor takes the ports its steps read, `(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig)`, and builds the header, claim, grant and root steps itself: the container resolves a driver only as its port's binding, so a chain of injected step drivers could not be wired. A host override calls `super(tree, granted, config)` and builds its own extra step (tenancy's from the same tree).
- A generated endpoint's `call` parameter is now `ServedCallOptions` (`KeyCallOptions` with every field optional, plus `scope`). Generated code is rewritten by `stackra gen`; hand-written code that called `serveGuardedCall` keeps working, but asks no scope unless it calls `servedCallOptions`.
- `@stackra/app` now depends on `@stackra/scope` and `@stackra/database` at run time (both already came with `@stackra/identity`).
