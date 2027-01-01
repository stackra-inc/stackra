<!-- Purpose: rules for agents working in @figentra/worker-turbo-cache. Boundary: member guidance only. Runtime: docs. Governing contract: ADR 0026 (amendment 2026-12-09), ADR 0289 (decision 2), ADR 0284 (decision 8). -->

# AGENTS — @figentra/worker-turbo-cache

Stackra's Turborepo remote cache: a Cloudflare Worker (`stackra-turbo-cache`) serving turbo's v8 artifacts API from
the R2 bucket `turbo-cache` (ADR 0026). Member at `workers/turbo-cache` (`tier:app`, the tier `workers/*` reuses). The
entry is `src/main.ts`, built by tsdown into `dist/main.mjs`, which wrangler deploys. Read `README.md` first.

## Rules that fail the build

- Versions are `catalog:<name>` or `workspace:*` only; `wrangler` comes from `catalog:deploy`.
- `tsconfig.json` extends one `@stackra/typescript-config` preset and nothing else.

## Rules agents follow

- Never run `wrangler deploy`, `wrangler secret …` or anything that changes the Cloudflare account. Only
  `.github/workflows/deploy-turbo-cache.yml` deploys (main pushes and `workflow_dispatch`, never a pull request).
- The hosts `turbo.figentra.com` (main) and `turbo.stackra.figentra.com` (kept, permanently) are the Custom Domains in
  runway.yaml (`targets.cloudflare-workers.members.turbo-cache`); keep `workers_dev` false.
- The deploy job runs in the `static` environment and decrypts only `ci/deploy` and `ci/build/turbo`; never give it a
  scope that pull requests can read.
- Fail closed: a missing token or setting answers 503 before any bucket call. Never add a default token or skip auth.
- Compare tokens only through `resolveIdentity` / `tokensMatch` (constant time); never log a token, hash, header or
  artifact body.
- The namespace of every key is the token's (`resolveIdentity`), never the request's `teamId` or `slug` (STA-3969).
  A `read` token never writes (403) and an upload never overwrites a fresh artifact (409, R2 conditional put).
- Only a token pull requests can never read (vault ci-production `/ci/turbo`) may have namespace `trusted`; the
  migration token stays in `pr`. Release and deploy workflows never use ci/build/turbo with the remote cache on
  (`tools/scripts/__tests__/turbo-cache-trust.test.mjs`).
- Every limit or TTL is a `vars` entry read by `readSettings`, never a literal in the handler.
- A namespace or hash reaches an R2 key only after `NAMESPACE_PATTERN` / `ARTIFACT_HASH_PATTERN`.
- Name new declarations by scope or team, never tenant (R-59).
- Tests run in Node against `memoryBucket()`; the repo has no Workers test pool.
- Keep the `observability` block in `wrangler.jsonc` (Workers Logs, STA-1573): change the sampling there, and the
  uptime probe in the root `runway.yaml` `observability.uptime`, never in code.

## Tasks

`pnpm turbo run <task> --filter=@figentra/worker-turbo-cache` — `build`, `test`, `typecheck`, `lint`, `format`,
`format:check`, `clean`.

## PII

| Data | Where | Handling                                                                    |
| ---- | ----- | --------------------------------------------------------------------------- |
| None | R2    | Stores build outputs keyed by team and task hash; no personal data handled. |
