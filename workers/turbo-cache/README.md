<!-- Purpose: what @figentra/worker-turbo-cache is, its API, settings, layout, deploy, the owner runbook and the CI env it needs. Boundary: member documentation only. Runtime: docs. Governing contract: ADR 0026, ADR 0289 (decisions 1 and 2), ADR 0171 (decision 6), ADR 0284 (decision 8), ADR 0173. -->

# @figentra/worker-turbo-cache

Stackra's Turborepo remote cache: one Cloudflare Worker (`stackra-turbo-cache`) that implements Turborepo's
remote-cache HTTP API (v8 artifacts) over an R2 bucket
([ADR 0026](../../apps/docs/src/docs/adr/0026-turborepo-remote-cache-on-r2.mdx), built now by
[ADR 0289](../../apps/docs/src/docs/adr/0289-runway-and-environments-workers-one-encore-app-previews-and-publishing.mdx)
decision 2). No Vercel account is involved; switching provider changes only `TURBO_API` and `TURBO_TOKEN`.

## API

Every request needs `Authorization: Bearer <token>`. The token must be one of the hashed entries of
`TURBO_CACHE_TOKENS` (the SHA-256 of the bearer is compared with every entry in constant time) or, during the
migration, the Worker secret `TURBO_CACHE_TOKEN`. Each token carries, on the server, a role (`read` or `readwrite`)
and a namespace, and every key is `<TURBO_CACHE_KEY_PREFIX><namespace>/<hash>`. Turbo's `teamId` and `slug` queries
are ignored: a client can never choose another namespace (STA-3969). When no token is configured, or a setting is
missing or invalid, every request gets 503: the cache fails closed.

### Trust split (STA-3969, ADR 0026 amendment 2026-12-09)

| Namespace | Who holds the token                                         | Role        | Signature key                 | Vault folder                       |
| --------- | ----------------------------------------------------------- | ----------- | ----------------------------- | ---------------------------------- |
| `pr`      | pull requests, branches, main CI, smokes (`ci/build/turbo`) | `readwrite` | the pull-request key          | ci-build `/ci/turbo`               |
| `trusted` | release builds only (`ci/production/turbo`)                 | `readwrite` | the trusted key, its own      | ci-production `/ci/turbo`          |
| none      | deploys (`runway-cloudflare-workers.yml`, `runway-image.yml`) | none      | none (`TURBO_CACHE=local:rw`) | none                               |

A release build therefore never reads an artifact a pull request could have written: the `pr` token cannot reach
`trusted`, the Worker refuses to overwrite an artifact, and turbo rejects a tag made with the other key.
`tools/scripts/__tests__/turbo-cache-trust.test.mjs` fails if a release or deploy workflow reads the pull-request
identity with the remote cache on. Pull requests do not read `trusted`: verifying its tags would need the trusted
signature key, so they get their cache hits from earlier pull-request and main CI runs in `pr`.

| Method and path             | Answer                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /v8/artifacts/status`  | `200 { "status": "enabled" }`                                                              |
| `POST /v8/artifacts/events` | `200`, the usage events are dropped                                                        |
| `PUT /v8/artifacts/:hash`   | `202 { "urls": ["<namespace>/<hash>"] }`; keeps `x-artifact-tag` and `x-artifact-duration` |
| `GET /v8/artifacts/:hash`   | `200` with the bytes and `x-artifact-tag`, or `404`                                        |
| `HEAD /v8/artifacts/:hash`  | `200` with `x-artifact-tag`, or `404`                                                      |
| `POST /v8/artifacts`        | `{ hashes }` in; `{ <hash>: { size, taskDurationMs, tag } \| { error: { message } } }` out |

Errors use `{ "error": { "code", "message" } }`: 400 (hash shape, query body), 401 (token), 403 (a `read` token's
upload), 404, 405, 409 (an artifact with that hash exists: uploads never overwrite; the write is an R2 conditional put,
`etagDoesNotMatch: "*"`, or `etagMatches` the expired object it replaces), 411 (upload without Content-Length),
413 (over the size setting), 503 (not configured). Artifacts are opaque: turbo
signs them (`remoteCache.signature: true` in the root `turbo.jsonc`) and rejects a bad tag itself.

Every answer carries `x-stackra-version`, the id of the Worker version that gave it (the `CF_VERSION_METADATA`
binding). Runway's deploy smoke reads it on the status check, so a smoke that reaches the old version fails instead of
passing (STA-2786).

## Settings

Every limit is a `vars` entry in `wrangler.jsonc` (change it there, or in the dashboard, without a code change).

| Variable                         | Default     | Meaning                                                                     |
| -------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `TURBO_CACHE_MAX_ARTIFACT_BYTES` | `104857600` | largest upload (100 MiB); bigger gets 413                                   |
| `TURBO_CACHE_KEY_PREFIX`         | `v8/`       | prefix of every R2 key                                                      |
| `TURBO_CACHE_TTL_SECONDS`        | `604800`    | an older artifact is a miss (7 days: turbo's `cacheMaxAge` and the R2 rule) |
| `TURBO_CACHE_MAX_QUERY_HASHES`   | `100`       | most hashes one `POST /v8/artifacts` may ask about                          |
| `TURBO_CACHE_TOKENS`              | `[]`                   | JSON array of `{ name, sha256, role, namespace }`, the accepted tokens by hash |
| `TURBO_CACHE_LEGACY_NAMESPACE`    | `pr`                   | the namespace of the migration token                                         |
| `TURBO_CACHE_LEGACY_WRITES_UNTIL` | `2026-12-23T00:00:00Z` | the cutover: from it on the migration token only reads                       |
| `TURBO_CACHE_TOKEN` (secret)      | none                   | the migration token (CI's old single token); remove after the cutover        |

## Layout

| Path                   | Holds                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `wrangler.jsonc`       | Worker name, account, pinned compatibility date, the R2 binding, the settings          |
| `src/main.ts`          | the Worker entry                                                                       |
| `src/cache/`           | `handleTurboCacheRequest`, `readSettings`, `tokensMatch`                               |
| `src/constants/`       | the hash and team shapes allowed into a key                                            |
| `src/interfaces/`      | the environment, the R2 binding (structural) and the settings                          |
| `src/cache/__tests__/` | unit tests in Node against an in-memory R2 stand-in (`fixtures/memory-bucket.fixture`) |

## Commands

| Command                                            | Does                                       |
| -------------------------------------------------- | ------------------------------------------ |
| `pnpm --filter @figentra/worker-turbo-cache build` | bundle `src/main.ts` into `dist/main.mjs`  |
| `pnpm --filter @figentra/worker-turbo-cache dev`   | build, then `wrangler dev` with a local R2 |
| `pnpm --filter @figentra/worker-turbo-cache test`  | the unit tests                             |
| `typecheck` / `lint` / `format`                    | the usual checks                           |

## Deploy (CI only)

`.github/workflows/deploy-turbo-cache.yml` deploys on every push to `main` that touches `workers/turbo-cache/**` (or the
workflow), and by hand (`workflow_dispatch`, main only; a `sha` input redeploys an earlier commit of main). Never on a
pull request. It calls `runway-cloudflare-workers.yml`, whose steps are:

1. install, then gen and test this member (a failing test never reaches Cloudflare);
2. decrypt `TURBO_TOKEN` from the sops scope `ci/build/turbo` (STA-1393) and `CLOUDFLARE_API_TOKEN` from `ci/deploy`
   over GitHub OIDC (ADR 0525);
3. `stackra deploy --env production --kind web --member turbo-cache`, Runway's `cloudflare-workers` provider, reading
   the `turbo-cache` entry of the root `runway.yaml`: it refuses an empty `TURBO_TOKEN` by name before anything ships,
   builds, deploys with the commit as the message (which also attaches the Custom Domains `turbo.figentra.com` and
   `turbo.stackra.figentra.com`, runway.yaml's `customDomains` rendered as `routes`), sets `TURBO_CACHE_TOKEN` from `TURBO_TOKEN` through `wrangler secret bulk` on stdin,
   then retries `GET /v8/artifacts/status` on each host with the bearer until it answers 2xx from the new version, ten
   minutes at most (a new Custom Domain needs a few minutes for its certificate).

Identity: the job runs in the GitHub environment `static`, whose OIDC subject `figentra/infra` already grants the
`ci/deploy` and `ci/build/turbo` scopes (the `deploy-static.yml` grant), so no identity, grant or environment is
created. A scope that pull requests can read is never used for it.

Never run `wrangler deploy` or `wrangler secret put` by hand.

## Owner runbook

The owner's only steps; everything else is the workflow's. The first-time setup below made the single migration
token; the scoped tokens that replace it are under [Scoped tokens](#scoped-tokens-sta-3969).

1. Make two random values on your own machine: `openssl rand -hex 32`, twice (one token, one signature key).
2. In the sops scope `ci/build/turbo` (STA-1393, ADR 0525; `CLOUDFLARE_API_TOKEN` stays in `ci/deploy`), add with
   `pnpm secrets:put <NAME> --scope ci/build/turbo`:

   | Secret                             | Value                                |
   | ---------------------------------- | ------------------------------------ |
   | `TURBO_TOKEN`                      | the first value                      |
   | `TURBO_REMOTE_CACHE_SIGNATURE_KEY` | the second value                     |
   | `TURBO_TEAM`                       | `stackra`                            |
   | `TURBO_API`                        | `https://turbo.figentra.com`         |

   `CLOUDFLARE_API_TOKEN` is already there (the static and docs deploys use it); it needs the Workers Scripts, Workers
   Custom Domains (zone `figentra.com`) and R2 edit permissions.

3. Run the workflow once: GitHub, Actions, "Deploy turbo cache", Run workflow on `main`. It ends with the smoke test.

### Scoped tokens (STA-3969)

Hashes are not secrets (each is the SHA-256 of a 256-bit random value), so the token list is reviewed config in
`wrangler.jsonc`; the tokens themselves live only in the vault. Never paste a token into a pull request, a chat or a
log.

1. On your own machine, make four values with `openssl rand -hex 32`: a pull-request token, a pull-request signature
   key, a trusted token and a trusted signature key.
2. Vault ci-build, environment prod, folder `/ci/turbo` (scope `ci/build/turbo`): replace `TURBO_TOKEN` with the
   pull-request token and `TURBO_REMOTE_CACHE_SIGNATURE_KEY` with the pull-request key. Keep `TURBO_API` and
   `TURBO_TEAM`.
3. Vault ci-production, environment prod, new folder `/ci/turbo` (scope `ci/production/turbo`): add `TURBO_TOKEN` (the
   trusted token), `TURBO_REMOTE_CACHE_SIGNATURE_KEY` (the trusted key, never stored anywhere else), `TURBO_API`
   (`https://turbo.figentra.com`) and `TURBO_TEAM` (`stackra`).
4. Hash each token without echoing it: `printf %s "$TOKEN" | shasum -a 256 | cut -d' ' -f1`. Set
   `TURBO_CACHE_TOKENS` in `wrangler.jsonc` to
   `[{"name":"pr-ci","sha256":"<pr hash>","role":"readwrite","namespace":"pr"},{"name":"trusted-release","sha256":"<trusted hash>","role":"readwrite","namespace":"trusted"}]`
   in a pull request; its merge deploys the Worker.
5. Prove it by metadata: a release run's turbo summary shows remote hits or uploads, and a pull request's upload of an
   existing hash answers 409 in the Worker logs.

The migration token (`TURBO_CACHE_TOKEN`, set from ci-build `TURBO_TOKEN` on each deploy) works only in `pr` and only
reads from the cutover, `TURBO_CACHE_LEGACY_WRITES_UNTIL` (2026-12-23T00:00:00Z). After step 4 it equals the
pull-request token, which the table resolves first.

### Rotating a cache token

Overlap, never revoke-first ([Secrets: Rotation](../../docs/internal/runbooks/secrets.mdx#rotation)):

1. Make the new value and add its hash to `TURBO_CACHE_TOKENS` as a new entry (a new `name`, the same role and
   namespace) in a pull request; its merge deploys the Worker, which then accepts both.
2. Replace `TURBO_TOKEN` in the vault folder that holds it (ci-build `/ci/turbo` for `pr`, ci-production `/ci/turbo`
   for `trusted`).
3. After one green run that uses it, remove the old entry in a second pull request.

Rotating a signature key needs no Worker change: replace it in its folder. The artifacts signed with the old key miss
until they expire (7 days).

## Infrastructure

The bucket `turbo-cache` and its 7-day lifecycle rule (`expire-after-7-days`) exist; the deploy no longer creates
them. `@stackra/infra-cloudflare` (`src/node/turbo-cache/`) declares the same bucket and rule, which Runway's infra
step applies (STA-1921). The deploy attaches the Custom Domain; when that stack is applied, leave its `domain` unset so
the Custom Domain has one owner (wrangler).

## CI env (owned by the testing session's ci.yml)

Decrypted from the sops scope `ci/build/turbo` over OIDC (ADR 0026 decision 2, STA-1393, ADR 0525):

| Variable                           | Value                                                              |
| ---------------------------------- | ------------------------------------------------------------------ |
| `TURBO_API`                        | `https://turbo.figentra.com` (or the stackra host), no trailing /  |
| `TURBO_TOKEN`                      | a token whose hash is in `TURBO_CACHE_TOKENS` (namespace `pr`)     |
| `TURBO_TEAM`                       | the team key, letters, digits, `_` or `-` (for example `figentra`) |
| `TURBO_REMOTE_CACHE_SIGNATURE_KEY` | the pull-request HMAC key (`signature: true`), never the trusted one |

With those set, turbo uses the remote cache on its own (`remoteCache.enabled: true`); no `--remote-cache` flag is
needed. `--remote-only` skips the local cache; `--cache=local:rw,remote:r` keeps a job read-only (for pull requests from
forks). `ci.yml` reads them; this member's deploy job does not change it.

## Monitoring

Workers Logs are on at one request in ten (`observability` in `wrangler.jsonc`). Better Stack probes
`GET /v8/artifacts/status` without a token and counts 401 as up, since 503 means a missing setting (root `runway.yaml`
`observability.uptime` entry `turbo-cache`, applied by `apply-observability.yml`;
[Monitoring runbook](../../docs/internal/runbooks/monitoring.mdx), STA-1573).

## Not built

- The ci.yml env: built on branch `turbo-remote-cache` (STA-1393), not landed yet.
- Usage events are dropped, not counted; `GET /v2/user` and `/v2/teams` (turbo's `login` flow) are not served.
- No per-repository namespace: every repository's pull requests share `pr`, and their release builds share `trusted`.
- `runway-npm.yml` pins secrets-decrypt to a SHA from before `ci/production/turbo`; until the pin moves, its release
  builds use the local cache.
