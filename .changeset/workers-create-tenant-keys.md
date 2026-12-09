---
"@stackra/runway": patch
"@stackra/cli": patch
"@stackra/app": patch
---

`stackra create --target workers` makes an app gen accepts again when a service installs `@stackra/tenancy`
(STA-3671). Runway's new `WORKERS_PACKAGE_PRESETS` holds the Workers presets that apply only to a service that installs
a package: for `@stackra/tenancy`, `tenancy.tenant_keys` on the `secret` KeyProvider and the `postgres` store, and the
root key secret `STACKRA_TENANT_ROOT_KEYS`. `create --target workers` writes that config into every environment and a
`secretsStore` block on the service's member (`<SERVICE>_SECRETS_STORE_ID`, one store secret per environment), so gen
no longer refuses the new app with `worker_driver_not_loadable`. In dev on local workerd, `stackra dev` generates a dev
root key once (kept in `.stackra/dev-secrets.json`) and hands it to the Worker in `.dev.vars`, and `@stackra/app/worker`
reads a plain string binding for a Secrets Store ref on a developer machine only (`STACKRA_WORKER_PLATFORM=local`).
