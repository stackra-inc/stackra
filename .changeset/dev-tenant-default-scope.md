---
"@stackra/app": patch
"@stackra/scope": patch
"@stackra/tenancy": patch
"@stackra/iam": patch
"@stackra/cli": patch
"@stackra/gen": patch
---

Under `stackra dev`, the dev token now acts in a dev tenant by default, so a fresh app's tenant-owned writes work
(STA-2829, found by the create smoke test: `POST /app/notes` answered 500, `Value for Note.tenantId is required`). The
workspace's `.stackra/dev-issuer.json` gains a dev scope id (added once to an existing file), which `stackra dev`
passes to the service in the dev key set (`stackra_dev_scope`) and `devSignInScope` (new, `@stackra/app/server`)
reads. The generated boot of a service with `@stackra/iam`, `@stackra/app`, `@stackra/scope` and `@stackra/tenancy`
adds that node under the root at the tenant level (`seedDevTenant`, new, `@stackra/tenancy/node`, over
`seedScopeNode`, new, `@stackra/scope/node`) and gives the dev user owner there in that tenant's own partition
(`seedDevOwner` takes the dev scope as a new optional fourth argument). Without tenancy the node takes the first level
the tree allows, and without the scope tree the dev scope is a partition only. `stackra dev token` defaults to that
scope; `--scope` with `--scope-id` still names another, and `--platform` (new) mints the platform caller. Separately,
a tenant-owned row written with no tenant (a platform caller's insert) is refused `tenant_required` (412) by
`TenantRequiredSubscriber` (new, `@stackra/tenancy/node`), which the generated boot registers for a service that runs
`@stackra/tenancy`, instead of the ORM's 500. Nothing dev-only runs outside `stackra dev`. Run `stackra gen` to
rewrite the boot.
