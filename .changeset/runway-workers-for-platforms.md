---
"@stackra/runway": minor
"@stackra/app": minor
"@stackra/gen": patch
"@stackra/cli": minor
---

A whole Stackra app can now ship as one Cloudflare Worker into a Workers for Platforms dispatch namespace (ADR 0542
amendment of 2026-12-08). `@stackra/app/worker` adds `createWorkerBundle`, the app router that serves every service's
generated Workers entry from one script: mounts by path prefix, queues by consumer, crons by expression, and calls to
`https://<service>.stackra.internal` answered in process with no network hop. Runway adds the `cloudflare-wfp`
destination: it merges the services' facts (`mergeWorkerBuildFacts`), writes the bundle entry, bundles it with
wrangler and uploads it through the Workers for Platforms API as a user Worker named and tagged by app and tenant
(`targets.cloudflare-wfp` names the namespace, ids, bindings, the outbound hook to the platform's gateway and the tick
route the crons run from). A deploy or a removal refuses a live script whose tags name another app, environment or
tenant (`wfpOwnerIssuesOf`), so a script name collision never replaces another tenant's Worker. A deploy whose bundle
hash is live uploads nothing; a dry run checks and builds but uploads
nothing. The `WorkersForPlatforms` port has a Cloudflare API driver and a memory driver for tests. Gen writes the
Workers target for an environment that sends its services to `cloudflare-wfp`. The CLI adds
`stackra runway wfp:bundle` (build the bundle with no account) and `stackra runway wfp:remove` (remove the app's user
Worker, `--dry-run` to print only).
