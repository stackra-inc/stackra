---
"@stackra/app": patch
"@stackra/scope": patch
"@stackra/tenancy": patch
"@stackra/iam": patch
"@stackra/cli": patch
"@stackra/gen": patch
"@stackra/segments": patch
"@stackra/consent": patch
"@stackra/loyalty-kit": patch
"@stackra/panel": patch
---

Under `stackra dev`, the dev token now acts in a dev tenant by default, so a fresh app's tenant-owned writes work
(STA-2829, found by the create smoke test: `POST /app/notes` answered 500, `Value for Note.tenantId is required`).
`stackra dev` names the workspace's dev scope (the seeded dev user's id under the `scp_` prefix, so nothing is stored)
in the dev key set (`stackra_dev_scope`), which `devSignInScope` (new, `@stackra/app/server`) reads. The generated
boot of a service with `@stackra/iam`, `@stackra/app`, `@stackra/scope` and `@stackra/tenancy` adds that node under the
root at the tenant level (`seedDevTenant`, new, `@stackra/tenancy/node`, over `seedScopeNode`, new,
`@stackra/scope/node`) and gives the dev user owner there in that tenant's own partition (`seedDevOwner` takes the dev
scope as a new optional fourth argument); without tenancy the node takes the first level the tree allows, and when the
boot cannot add it, it warns and names `--platform`. `stackra dev token` defaults to that scope; `--scope` with
`--scope-id` still names another, and `--platform` (new) mints the platform caller. Separately, a tenant-owned row
written with no tenant (a platform caller's insert) is refused `tenant_required` (412) by `TenantRequiredSubscriber`
(new, `@stackra/tenancy/node`), which the generated boot registers for a service that runs `@stackra/tenancy`, instead
of the ORM's 500. Nothing dev-only runs outside `stackra dev`. Run `stackra gen`, then restart `stackra dev`.
The generated files of `@stackra/segments`, `@stackra/consent`, `@stackra/loyalty-kit` and `@stackra/panel` are
regenerated: only the order of the tenant field changes.
