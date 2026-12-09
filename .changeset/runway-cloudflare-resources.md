---
"@stackra/runway": minor
---

Create the Cloudflare queues, R2 buckets and KV namespaces a product's Worker members declare (STA-3856, plan gap G5).

- `runway resources <plan|apply> <env> [--names]` reads `targets.cloudflare-workers.members`: a generated service's
  queues from gen's facts with the environment prefix, plus the dead letter queue of each consumed queue; its R2
  buckets (named by their `service.buckets` variable, else `<worker>-<binding>`); its KV namespaces (titled
  `<worker>-<binding>`); and a hand-written member's `wrangler.jsonc` queues, buckets and placeholder KV ids.
  `--names` prints the plan and calls nothing, `plan` compares with the account, `apply` creates only what is missing.
  It never deletes, and it refuses a KV title two namespaces share.
- `apply` records the bucket names and namespace ids in `.stackra/runway/cloudflare-resources.<env>.json`;
  `cloudflareResourceEnvOf(root, env)` reads them back for the Workers deploy.
- New exports: the `CloudflareResources` port, `CloudflareResourceKind`, `cloudflareResourcePlanOf` and its types from
  `.`; `CloudflareApiResourcesDriver`, `MemoryCloudflareResourcesDriver`, `provisionCloudflareResources` (the stage
  `stackra runway up` calls), `readCloudflareResourcePlan`, `writeCloudflareResourceIds`, `cloudflareResourceEnvOf`
  and `CLOUDFLARE_RESOURCES_FILE` from `./node`.
