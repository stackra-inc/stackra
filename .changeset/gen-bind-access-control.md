---
"@stackra/gen": minor
---

A service that declares `@stackra/iam` and `@stackra/scope` now gets the action pipeline's `AccessControl` in its
generated wiring, bound to IAM's `iam` driver, so a signed-in call is decided by the policy decision point instead of
failing with 500 "AccessControl is not bound". Its `PolicySource` defaults to the production `store` source (the
snapshots the IAM service's events keep), never the memory one: a principal with no stored snapshot holds nothing, so a
fresh service answers 403 until a grant reaches it. With `@stackra/database` declared, `PolicySnapshotStore` defaults
to `postgres` (the hosted `iam.policy_snapshots` table) and a service that declares `@stackra/scope` binds `ScopeTree`
to `postgres`. A service without `@stackra/scope` gets no `AccessControl` row, since IAM's driver reads the scope tree.
