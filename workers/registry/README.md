<!-- Stackra file contract. Purpose: the README of @figentra/worker-registry, the Figentra Registry (Stackra npm registry) Worker: namespaces and their display configuration, routes, storage, publishing, read rules, the licence engine and its API, settings, layout, deploy and the owner runbook (deploy through Runway's cloudflare-workers provider, first publish of the presets). Boundary: documentation only; ADR 0453 is the decision. Runtime: documentation. Governing contract: ADR 0453; ADR 0284; ADR 0289; ADR 0173; ADR 0007. -->

# @figentra/worker-registry

The Figentra Registry: one Cloudflare Worker (`stackra-registry`) at `https://npm.figentra.com/` (ADR 0025), also
answering on `https://npm.stackra.figentra.com/`, permanently (STA-2892), and on `https://registry.figentra.com/`
(STA-3774), that serves
every `@stackra/*` and `@stackra-pro/*` item (packages, skills, agents, MCP servers and plugins) over the subset of the
npm registry protocol that npm, pnpm and Yarn need
([ADR 0453](../../apps/docs/src/docs/adr/0453-the-stackra-registry-one-npm-compatible-store-on-cloudflare-and-our-own-licence-engine.mdx)).
R2 holds the bytes, D1 the truth, KV the caches. It never proxies an upstream.

## Consumers

```ini
@stackra:registry=https://npm.figentra.com/
@stackra-pro:registry=https://npm.figentra.com/
//npm.figentra.com/:_authToken=${STACKRA_LICENCE_TOKEN}
```

An `.npmrc` or lockfile that names `npm.stackra.figentra.com` keeps working: package metadata read on a host names its
tarballs and attestations on that same host (`src/http/answer-host.ts`), and each host keeps its own cached packument. A
request on a host the Worker does not list gets URLs on the main host.

`@stackra` reads need no token (a token sent is ignored). `@stackra-pro` reads need a licence token whose licence is
active, inside its dates plus the grace days, with a grant covering the name: no or unknown token is 401, anything
else refused is 403. A name with an `internal` row in `name_rules` (today `@stackra-pro/ui`, ADR 0461 decision 3) is
read only by an internal licence whose grants cover it; a customer licence, `names: "*"` included, gets 403, and the
catalogue never lists it.

`@figentra` (migration `0003`, owner decision D9) is an `internal` scope: the brand kits `@figentra/brand-<id>`
(figentra, os, stackra, commerce, pay, tamo, academy, bistro, juristra, organza, jute, velora), read only by an
internal licence with an `@figentra` grant (`STACKRA_REGISTRY_TOKEN` in the brand tooling): no or unknown token is 401,
any other licence 403. Its licence rule is `commercial`, and the catalogue never lists it.

`@figentra-oss` (migration `0005`, owner decision of 2026-10-31) is an `open` scope for Figentra's open products,
first Figentra Flow: reads need no token, as `@stackra`, and its licence rule is `open-source` (MIT, or another open
licence with a NOTICE).

`@tanel` (migration `0019`, owner and Tanel CTO, 2026-12-08) is an `open` scope with no item or trusted publisher yet;
it will carry the Tanel CLI and SDK, its MCP server, teammate skill packs and templates. Its publisher row comes with
the first Tanel release workflow that publishes to it. Migration `0020` makes it proprietary, all rights reserved: the
`commercial` licence rule, so anyone may install with no token, but a publish must name `SEE LICENSE IN LICENSE`, ship
a LICENSE file and no `src/` or source map, and the browser labels it "Proprietary", never "Open". Opening it is the
owner's call (a new migration setting `open-source`). Migration `0021` points an app template's "Use in Tanel" link at
`app.tanel.figentra.com/new?template={short}` and a teammate's at `/team/{short}` (the gallery link stays on the page).

## Routes

| Method and path                                              | Does                                                             | Auth                        |
| ------------------------------------------------------------ | ---------------------------------------------------------------- | --------------------------- |
| `GET /`, `GET /ar/` (`?q=`, `?kind=`)                        | browser: the namespaces home; any other client: namespaces JSON  | none                        |
| `GET /@scope`, `GET /ar/@scope` (`?q=`, `?kind=`)            | browser: one namespace's page; any other client: 404 JSON        | public scopes only          |
| `GET /package/@scope/name`, `GET /ar/package/@scope/name`    | the browser: one package (README, versions, install, provenance) | scope read rule (see below) |
| `GET /-/ping`                                                | health                                                           | none                        |
| `GET /-/whoami`                                              | `ci:<repository>` for a publish token, the holder for a licence  | any token                   |
| `GET /@scope/name`                                           | packument; the install media type gets the abbreviated form      | scope read rule             |
| `GET /@scope/name/<version-or-tag>`                          | one version manifest                                             | scope read rule             |
| `GET /@scope/name/-/name-<version>.tgz`                      | tarball from R2                                                  | scope read rule             |
| `PUT /@scope%2fname`                                         | publish one version, or deprecate (no attachment)                | publish token for the name  |
| `GET /-/package/@scope%2fname/dist-tags`                     | dist-tags                                                        | scope read rule             |
| `PUT`, `DELETE /-/package/@scope%2fname/dist-tags/<tag>`     | move or drop a tag (`latest` cannot be dropped)                  | publish token for the name  |
| `POST /-/npm/v1/oidc/token/exchange/package/@scope%2fname`   | GitHub ID token for a publish token                              | GitHub OIDC                 |
| `GET /-/npm/v1/keys`                                         | the signing keys in npm's shape                                  | none                        |
| `GET /-/npm/v1/attestations/@scope%2fname@<version>`         | the provenance bundle                                            | scope read rule             |
| `GET /-/stackra/v1/catalogue?kind=&scope=&q=&cursor=&limit=` | `CataloguePage`, newest publish first                            | none                        |
| `GET /-/stackra/v1/catalogue/@scope/name`                    | one `CatalogueItem` with its versions                            | none                        |
| `GET /-/stackra/v1/cover/@scope/name/<version>`              | the version's declared card cover or icon (open scopes only)     | none                        |
| `GET /-/stackra/v1/entitlements`                             | `{ holder, grants, expiresAt, status }`                          | licence token               |
| `/-/stackra/v1/licences…`                                    | the licence API (below)                                          | issuer token                |
| `PUT /-/user/*`                                              | 403: there is no login, see the licence docs                     | —                           |
| `DELETE` of a package or version                             | 405: versions are immutable                                      | —                           |
| anything else (search, audit, unknown or unscoped names)     | 404                                                              | —                           |

Every answer carries `x-stackra-version`, the id of the Worker version that gave it (the `CF_VERSION_METADATA`
binding). Runway's deploy smoke reads it on `/-/ping` and `/-/npm/v1/keys` at 0% and at each of the 10/50/100 steps, so
a smoke that reaches the old version fails instead of passing (STA-2786).

## Browser

The Worker also serves the Figentra Registry, a read-only browser for people, in English (no prefix) and Arabic
(`/ar/`, right to left), on paths npm never asks for: `/`, `/ar…`, a bare `/@scope` and `/package/…`. Every npm route
parses and answers as before. `/` and `/@scope` answer HTML only to a request whose `Accept` names `text/html` (a
browser); npm, pnpm, Yarn, curl and agents get JSON there (`/`: the public namespaces with their counts per kind;
`/@scope`: npm's 404), with `Vary: accept`. Packument, tarball and attestation paths never redirect and never change.

- **Home** (`/`): "Figentra Registry" under the Figentra wordmark, one card per public namespace (every `open` and
  `licensed` scope row; never an `internal` one) with its logo, one line, item counts per kind, its access badge
  ("Open" for an open-source `open` scope, "Proprietary" for a `commercial` one, "Licensed" for `licensed`), and
  "coming soon" while it holds no item; kind chips with counts. `?q=` and `?kind=` search every namespace at once,
  results grouped by namespace. Public cache.
- **Namespace** (`/@scope`): the namespace in its own branding (logo, accent, ink and paper, docs, GitHub and gallery
  links, owner team), a health line (items, last update, deprecations, signed with provenance), the copy-able `.npmrc`
  for the host it was served on, one tab per kind with its count (the kinds it holds plus the kinds its configuration
  names, so an empty kind can still show), and its items grouped by `stackra.category`, each with its kind's action: a
  copy-able `pnpm add` (or the kind's configured command), an MCP config snippet for `mcp`, or a configured "use"
  link (for example "Use in Tanel" for templates and teammates). `?q=` searches only this namespace. An `internal` or
  unknown scope is the HTML 404, the same with or without a token. Public cache.
- **Host home**: a served host named in a namespace's `display.hosts` opens that namespace's page on `/`, in place and
  never as a redirect: `npm.stackra.figentra.com/` is the `@stackra` page, and its "Figentra Registry" link goes to the
  main host. `npm.figentra.com` and `registry.figentra.com` show the home.
- **Package** (`/package/@scope/name`): description, the install command (the `.npmrc` scope line, plus the
  `_authToken` line for a licensed scope, and `pnpm add`), licence (the `license` field; "Stackra Pro: a licence is
  needed" in a licensed scope; "Proprietary, all rights reserved" in an `open` scope with the `commercial` rule),
  versions and dist-tags. The README (from the latest tarball, rendered once and kept in KV), dependencies
  and provenance (repository, source commit, workflow and run from the stored SLSA statement) show only when
  `readAccess` lets the request read the name: always for `open`, with a licence token that may read it for
  `licensed` (otherwise metadata only), and an `internal` name is a 404 unless the token may read it. Gated pages are
  `private, no-store` with `Vary: authorization`. A browser sends no token on navigation, so the full Pro page is for
  clients that send `Authorization`; there are no accounts.
- **Cards** (STA-3826): every namespace and item card is the same size, in fixed bands: a cover on top, the body,
  the action and a footer pinned to the bottom, in a grid whose rows are all as tall as the tallest card. An item's
  cover is the image its package.json declares (`stackra.cover`, else `stackra.icon`: a relative path to a PNG, JPEG,
  WebP, AVIF, GIF or SVG inside the package), served by `GET /-/stackra/v1/cover/@scope/name/<version>` from the
  version's tarball (unpacked once, then kept in R2 under `covers/…`; immutable, `nosniff`, a sandboxing CSP; at most
  `REGISTRY_MAX_COVER_BYTES`). Only an `open` scope's covers are served; a Pro or undeclared item, and a namespace,
  gets a generated cover instead: an inline SVG pattern seeded by the name (the same every time, no request) in the
  namespace's accent, with a monogram tile (or the namespace's logo). The body shows the name on one line and
  the description's first sentence, clamped to three lines (the full description is on the package page); only an
  item with no description shows its agent-facing `stackra.summary` instead (owner ruling, 9 Dec 2026). The action is one install row whose command scrolls inside its own box beside an icon-only Copy
  button with an `aria-label`; the footer holds the version, the kind, the licence ("Open", "Pro" or "Proprietary",
  from the scope's rules and the `license` field) and the last update.
- **Rendering**: server-rendered HTML in `src/browse/`, no client framework and no dependency. The stackra theme of
  `@stackra/tokens` (colours, radius, Latin and Arabic type scales, motion) is copied into
  `src/constants/browse-style.constant.ts`; a namespace's colours reach its page through `--scope-accent`,
  `--scope-ink` and `--scope-paper`. One inline script (`browse-script.constant.ts`, allowed by its CSP hash) adds
  in-place page swaps with a progress bar and view transitions, back and forward, search as you type, and the Copy
  buttons; every page works without it. The CSP allows no external request (images only from the same origin, the
  cover route); README images become links, and logos are inline SVG.

### Namespaces

The namespace list and each namespace's branding are data: the `scopes` row's `display` column (JSON, migration
`0019`), read only by the browser (`src/browse/scope-brand-of.ts`), never by the read rule, the publish checks or the
npm routes. Adding a namespace is one `scopes` row (scope, read rule, licence rule, `display`) in a new numbered
migration, plus its trusted publisher when it publishes; no code. Every key is optional, and a missing or unusable
value falls back (the title to the scope, the logo to text):

| Key           | Value                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| `title`       | text, or `{ "en", "ar" }`                                                                                     |
| `description` | one line: text, or `{ "en", "ar" }`                                                                           |
| `logo`        | `{ "asset": "stackra-wordmark" }` (`SCOPE_LOGO_ASSETS`) or `{ "svg": "<svg …>" }`, plus `{ "text" }` fallback |
| `colors`      | `{ "accent", "ink", "paper" }`, each `#hex` or `oklch(…)`                                                     |
| `links`       | `{ "docs", "github", "gallery" }`, https only                                                                 |
| `owner`       | the owner team's name                                                                                         |
| `hosts`       | served hosts (REGISTRY_HOST or REGISTRY_ALIAS_HOSTS) whose `/` opens this namespace                           |
| `order`       | its place on the home page, lower first (default 1000, then by scope)                                         |
| `kinds`       | `{ "<kind>": { "label", "install", "use": { "url", "label" } } }`: tabs shown even when empty, tab labels,    |
|               | the install template and a "use" link template (`{name}`, `{bare}`, `{short}`; URL-encoded in a link)         |

Inline SVG must be one `<svg>` with no script, event handler, foreign object, style block, image, `url(…)` or
`href`/`src` outside itself; anything else falls back to the text logo. Example (`@stackra`, migration 0019):

```json
{
  "title": "Stackra",
  "description": { "en": "The TypeScript framework and design system for building Figentra products.", "ar": "…" },
  "logo": { "asset": "stackra-wordmark" },
  "colors": { "accent": "oklch(0.546 0.03 252)" },
  "links": { "docs": "https://docs.stackra.figentra.com", "github": "https://github.com/stackra-inc/stackra" },
  "owner": "Stackra",
  "hosts": ["npm.stackra.figentra.com"],
  "order": 10
}
```

A branding change is one `UPDATE scopes SET display = '…' WHERE scope = '…'` in a new migration.

## Licences

A licence is a `licences` row (`holder_ref`, the opaque Figentra OS account; `status` `active`, `suspended` or
`revoked`; `not_before`, `expires_at`; `internal`), its `licence_grants` (one row per scope and name, `*` for every
name; only `licensed` scopes) and its `licence_tokens`: `stkl_` and 43 base64url characters (32 random bytes), shown
once, stored as SHA-256 only, at most `REGISTRY_LICENCE_MAX_TOKENS` live ones, each revocable on its own. Reads stop
when the licence is suspended or revoked and `REGISTRY_LICENCE_GRACE_DAYS` after `expires_at`; the edge cache (the
registry's own named cache, never the zone-wide one) means a change is seen within `REGISTRY_TOKEN_CACHE_SECONDS`, and
at once in the data centre that served the licence API call, which drops that licence's cached tokens. `D1LicenceCheck` (`src/licence/`) is the `LicenceCheck` bound in
`main.ts`.

The licence API, the OS billing hook; it answers `RegistryLicence` of `@stackra/licensing/contracts`, and the
`registry` `LicenceIssuer` driver of `@stackra/licensing` is its client:

| Method and path                                               | Body                                                      | Answers |
| ------------------------------------------------------------- | --------------------------------------------------------- | ------- |
| `POST /-/stackra/v1/licences`                                 | `{ holderRef, grants, notBefore, expiresAt, tokenLabel }` | 201     |
| `PATCH /-/stackra/v1/licences/:id`                            | `{ expiresAt }` and/or `{ grants }`                       | 200     |
| `POST /-/stackra/v1/licences/:id/suspend`, `resume`, `revoke` | —                                                         | 200     |
| `POST /-/stackra/v1/licences/:id/tokens`                      | `{ label }`                                               | 201     |
| `DELETE /-/stackra/v1/licences/:id/tokens/:tokenId`           | —                                                         | 200     |

Every call sends `Authorization: Bearer <issuer token>` (401 otherwise) and `Idempotency-Key` (the OS event id; 400
without). A repeat of the same request answers the stored body with `idempotent-replayed: true` and `issuedToken: null`
(a token is shown once); the same key with another request is 409. Body errors are 400, a grant on a scope that is not
`licensed` or one token too many is 422, an unknown licence or token is 404, anything but `revoke` on a revoked
licence is 409. Every call writes an `audit_events` row (`licence.<action>`, the licence id, `issuer:<label>`, the key).

### Issuer tokens

The owner makes one per caller (OS billing), stores its value in the sops scope `products/os/production` (the OS licensing service reads it, ADR 0525;
migration 0002's "`/registry`" means the issuer token's old vault home) as
`REGISTRY_ISSUER_TOKEN` (the name `@stackra/licensing`'s `IssuerConfig` reads) and inserts only its hash:
`INSERT INTO issuer_tokens (hash, label, created_at) VALUES ('<sha256 hex>', 'os-billing', '<now>')`, through the
migration CI job or the Cloudflare dashboard. Rotate by inserting the new hash, then setting `revoked_at` on the old row.

### Internal licences

Only the owner sets `licences.internal = 1` (Figentra's own products, ADR 0461 decision 7); the licence API never does,
so no billing event can open an internal name. Issue the licence through the API, then set the flag on its id. The
API grants only `licensed` scopes, so the owner also inserts an internal scope's grant by hand:
`INSERT INTO licence_grants (licence_id, scope, name) VALUES ('<id>', '@figentra', '*')`.

## Publishing

Only the release workflows publish (`publishers` rows: `stackra-inc/stackra` for `@stackra`, `stackra-inc/stackra-pro` for
`@stackra-pro`, workflow `.github/workflows/release.yml`, ref `refs/heads/main`, environment `release`;
`figentra/brand`, `figentra/commerce`, `figentra/os`, `figentra/pay`, `figentra/invoicing`, `figentra/billing` and
`figentra/figentra` for `@figentra`, same workflow and ref, environments `brand-registry`, `release`, `release`, `release`, `release`, `release` and `release`; `figentra/flow` for `@figentra-oss`, same workflow and ref, environment `release`; matched on the numeric
repository and owner ids too). A publisher covers only the names its `names` list allows (migration `0022`, STA-3976): an
exact name or a `*`-ended prefix inside its scope, so core keeps `@stackra/*`, the template only `@stackra/starter`, and
each product repository only its own `@figentra/<product>-*` names; a new row with no names publishes nothing. A
dist-tag must start with a letter and may not look like a semver range (`1.x`, `v2`, `x`). The job asks GitHub for an ID token with audience
`npm:npm.stackra.figentra.com` and exchanges it for a `stkp_` publish token bound to one package for
`REGISTRY_PUBLISH_TOKEN_SECONDS`. A publish is refused when the version exists, the tarball is over the size limit,
package.json's name or version differs from the request, `stackra.kind` is unknown or a non-package item is not named
`@<scope>/<kind>-<name>` (a `contract` or `docs` item: `@<scope>/<name>-<kind>`), the scope's licence rule fails (commercial: the scope's licence string, a LICENSE file, and
in an `open` or `licensed` scope no `src/` and no `.map`, which an `internal` scope such as `@figentra` may ship; open-source: MIT,
or another open licence with a NOTICE), the client's integrity or shasum differs,
or the Sigstore bundle is missing, is for another digest or was signed by another workflow. A brand kit (`@figentra`, commercial)
therefore names `"license": "SEE LICENSE IN LICENSE"` and ships a LICENSE file beside its assets. Each version is signed
(ECDSA P-256 over `<name>@<version>:<integrity>`); every publish, tag change, deprecation and token exchange is an
`audit_events` row naming the workflow run. `audit_events` is append-only (migration `0023`): triggers refuse every
UPDATE and DELETE. The tarball and its bundle are written with an R2 conditional put (`If-None-Match: *`), so two
racing publishes of one version can never leave stored bytes that differ from the D1 row. The publish body is read as a
capped stream, never by trusting `Content-Length`. The signing key is imported non-extractable.

Deprecations and dist-tag moves come from the same workflow: its `registry_maintenance` dispatch applies the reviewed
list in `tools/release/registry-actions.json` through `tools/scripts/registry-maintain.mjs` (plan, scan, apply; a tag
moves only while it still names a listed bad version), after the owner approves `release` (STA-2863, the release
runbook's "Deprecate a version or move a tag back"). `src/publish/__tests__/registry-maintain.test.ts` runs that script
against this Worker.

## Settings

Every limit is a Worker var in `wrangler.jsonc` (`src/settings/read-settings.ts` refuses a missing one):

| Var                               | ADR setting                    | Default                                       |
| --------------------------------- | ------------------------------ | --------------------------------------------- |
| `REGISTRY_HOST`                   | —                              | `npm.figentra.com` (the main host)            |
| `REGISTRY_ALIAS_HOSTS`            | —                              | `["npm.stackra.figentra.com", "registry.figentra.com"]` |
| `REGISTRY_MAX_TARBALL_BYTES`      | `registry.maxTarballBytes`     | 52428800 (50 MiB)                             |
| `REGISTRY_MAX_UNPACKED_BYTES`     | —                              | 104857600 (gzip bomb guard)                   |
| `REGISTRY_MAX_BROWSE_UNPACKED_BYTES` | —                           | 33554432 (anonymous README and cover unpacks) |
| `REGISTRY_MAX_COVER_BYTES`        | —                              | 1048576 (largest declared card cover served)  |
| `REGISTRY_PUBLISH_TOKEN_SECONDS`  | `registry.publishTokenSeconds` | 900                                           |
| `REGISTRY_TOKEN_CACHE_SECONDS`    | `registry.tokenCacheSeconds`   | 15 (was 60 until STA-3976)                    |
| `REGISTRY_LICENCE_GRACE_DAYS`     | `registry.licence.graceDays`   | 3 (was 14 until STA-3976)                     |
| `REGISTRY_LICENCE_MAX_TOKENS`     | `registry.licence.maxTokens`   | 20 live tokens per licence                    |
| `REGISTRY_OIDC_ISSUER`            | —                              | `https://token.actions.githubusercontent.com` |
| `REGISTRY_OIDC_KEYS_SECONDS`      | —                              | 3600                                          |
| `REGISTRY_OIDC_REFETCH_SECONDS`   | —                              | 60 (fewest seconds between unknown-kid fetches) |
| `REGISTRY_OPEN_PACKUMENT_MAX_AGE` | —                              | 60 (also the keys and catalogue max-age)      |
| `REGISTRY_CATALOGUE_MAX_LIMIT`    | —                              | 100                                           |
| `REGISTRY_LICENCE_DOCS_URL`       | —                              | where `npm login` is pointed                  |
| `REGISTRY_SIGNING_KEY_EXPIRES`    | —                              | `""` (none)                                   |
| `REGISTRY_RETIRED_KEYS`           | —                              | `[]`                                          |
| `REGISTRY_OIDC_AUDIENCES`         | —                              | `""` (only `npm:<REGISTRY_HOST>`)             |
| `REGISTRY_READ_ONLY`              | —                              | `""` (`"true"`: every write answers 503)      |

Rate limits are the three `ratelimits` bindings of wrangler.jsonc, per client address (an IPv6 address by its /64) and
data centre: `READ_LIMIT` (every GET and HEAD, 6000 a minute), `WRITE_LIMIT` (every other method, 600 a minute) and
`UNPACK_LIMIT` (an anonymous README or cover unpack on a cache miss, 60 a minute). Over a limit the answer is 429 with
`Retry-After: 60`; a missing binding is `registry_misconfigured`, like a missing var.

Secret: `REGISTRY_SIGNING_KEY`, the PKCS#8 PEM of the ECDSA P-256 key (sops scope `ci/production/registry`). To rotate, move
the old key's SPKI (base64, from `/-/npm/v1/keys`) into `REGISTRY_RETIRED_KEYS` with its `expires`, then set the new
secret.

The registry fails closed when it is not configured: with a var missing or malformed, or `REGISTRY_SIGNING_KEY` unset,
empty or not a PKCS#8 key, every route (`/-/ping` included) answers `503 { "error": "registry_misconfigured" }`, and the
Worker log names the cause (`RangeError: REGISTRY_SIGNING_KEY is not set`), never a key or a var's value. Set the secret
or var and the next request serves normally; nothing else needs a restart.

## Layout

| Path                      | Holds                                                                                                                                                                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrangler.jsonc`          | Worker name, script, bindings, vars, the custom domain                                                                                                                                                                                                          |
| `migrations/`             | numbered D1 migrations; `0001` scopes and publishers, `0002` licences and `name_rules`, `0003` `@figentra`, `0004` `figentra/commerce`, `0005` `@figentra-oss`, `0006` `figentra/os`, `0008` `figentra/pay` and `figentra/invoicing`, `0009` `figentra/billing`, `0011` `figentra/figentra`, `0017` the move to `stackra-inc`, `0022` publisher name lists, `0023` append-only `audit_events` |
| `src/main.ts`             | the Worker entry: builds the dependencies, hands over to `handleRequest`                                                                                                                                                                                        |
| `src/http/`               | `parsePath`, `splitName`, the router, `json` and `failure`                                                                                                                                                                                                      |
| `src/npm/`                | the npm read routes (`handle*`), packument rendering and its KV cache, R2 keys                                                                                                                                                                                  |
| `src/publish/`            | publish and dist-tag writes, publish auth, tarball reader, digests, content checks                                                                                                                                                                              |
| `src/oidc/`               | GitHub OIDC verification, the key set, publisher matching, the token exchange                                                                                                                                                                                   |
| `src/access/`             | the `LicenceCheck` port, the edge-cache wrapper, the read rule (`gate`, `readAccess`)                                                                                                                                                                           |
| `src/licence/`            | the licence API, `LicenceStore`, `D1LicenceCheck`, token minting, grant folding                                                                                                                                                                                 |
| `src/signing/`            | the ECDSA P-256 signer, keyids, DER signatures                                                                                                                                                                                                                  |
| `src/catalogue/`          | the catalogue API and entitlements                                                                                                                                                                                                                              |
| `src/browse/`             | the browser: the namespaces home, namespace and package pages, the page shell, namespace branding (`scope-brand-of.ts`), kinds, Markdown, README and provenance readers                                                                                                |
| `src/store/`              | `RegistryStore`, every D1 query                                                                                                                                                                                                                                 |
| `src/settings/`           | the vars parsed into settings                                                                                                                                                                                                                                   |
| `src/bytes/`              | base64, base64url, hex, SHA-256 of a token                                                                                                                                                                                                                      |
| `src/constants/`          | Cache-Control values, the kinds list, the publish token prefix                                                                                                                                                                                                  |
| `src/interfaces/`         | one shape per file: bindings, env, settings, catalogue, D1 rows, verdicts                                                                                                                                                                                       |
| `src/__tests__/fixtures/` | D1 over node:sqlite with the migrations, R2/KV/cache/licence fakes, tarballs, a registry                                                                                                                                                                        |

One exported declaration per file, named after it (ADR 0305 rules 10 to 13).

## Commands

| Command                                         | Does                                                  |
| ----------------------------------------------- | ----------------------------------------------------- |
| `pnpm --filter @figentra/worker-registry build` | bundle `src/main.ts` into `dist/main.mjs` with tsdown |
| `pnpm --filter @figentra/worker-registry dev`   | build, then `wrangler dev` with local bindings        |
| `pnpm --filter @figentra/worker-registry test`  | the tests (node; no Workers pool needed)              |
| `typecheck` / `lint` / `format`                 | the usual checks                                      |

Never run `wrangler deploy` or `wrangler d1 migrations apply --remote` by hand. CI deploys
(`.github/workflows/deploy-registry.yml`, GitHub environment `registry`), on every push to main that touches this
member and by hand (Actions, "Deploy registry", Run workflow on `main`).

## Deploy and first publish (owner runbook)

Owner decision D8 (2026-10-28, stackra-212): deploy the registry now and publish only the five tooling presets as
`0.1.0-next.<n>` under the `next` dist-tag. Every step below is the owner's; agents run none of them. Commands that
need the account run where `CLOUDFLARE_API_TOKEN` is already in the shell's environment (never pasted into a
command line).

### 1. Resources

Either through Pulumi, adding `registryWorker` of `@stackra/infra-cloudflare/node` to the Cloudflare stack (no stack
calls it yet):

```ts
const registry = registryWorker({
  accountId,
  zoneId: zone.id,
  hostname: "npm.stackra.figentra.com",
  script: "stackra-registry",
  bucket: "stackra-registry",
  database: "stackra-registry",
  namespace: "stackra-registry-cache",
  importDomain: "<id of the npflared custom domain, ADR 0453 decision 17>",
});
export const registryD1DatabaseId = registry.database.id;
export const registryKvNamespaceId = registry.namespace.id;
```

or with wrangler once, from `workers/registry` (the bucket name and the database name must match `wrangler.jsonc`):

```sh
pnpm exec wrangler r2 bucket create stackra-registry
pnpm exec wrangler d1 create stackra-registry          # prints database_id
pnpm exec wrangler kv namespace create stackra-registry-cache   # prints id
```

Put the two ids into the GitHub environment `registry` (Settings, Environments) as **variables**, not secrets, and
never into `wrangler.jsonc` (it keeps the zero ids; CI substitutes them on the runner):

| Variable                   | Value                        |
| -------------------------- | ---------------------------- |
| `REGISTRY_D1_DATABASE_ID`  | the D1 uuid                  |
| `REGISTRY_KV_NAMESPACE_ID` | the KV namespace id (32 hex) |

Restrict the `registry` environment to `main`. The job decrypts its secrets as itself with the shared
`secrets-decrypt` action (ADR 0525): `figentra/infra` grants the GitHub OIDC subject in the repository's immutable
form, `repo:figentra@314302700/stackra@1425140001:environment:registry` (the plain `repo:figentra/stackra:...` form is
refused), the sops scopes `ci/production` (`CLOUDFLARE_API_TOKEN`) and `ci/production/registry`
(`REGISTRY_SIGNING_KEY`). The Cloudflare token in `ci/production` needs D1, Workers R2 Storage, Workers KV Storage and Workers
Scripts edit on the account, and Workers Routes edit on the `figentra.com` zone. The custom domain
`npm.stackra.figentra.com` had to leave the npflared `npm-registry` Worker first (decision 17); that one-off move is
done, and the workflow no longer carries its detach step.

### 2. Signing key

An ECDSA P-256 key in PKCS#8 PEM (the form `src/signing/create-signer.ts` imports), generated on the owner's machine
straight into the secrets inbox:

```sh
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ~/Secrets-inbox/REGISTRY_SIGNING_KEY.pem
pnpm secrets:import --scope ci/production/registry --dry-run   # then again without --dry-run
```

### 3. Issuer token

One per licence API caller (OS billing). Make the value, keep only its SHA-256 hex for D1, and import the value to
the sops scope `products/os/production` as `REGISTRY_ISSUER_TOKEN` the same way (never `ci/production/registry`: the
deploy job must not read it):

```sh
openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n' > ~/Secrets-inbox/REGISTRY_ISSUER_TOKEN
shasum -a 256 < ~/Secrets-inbox/REGISTRY_ISSUER_TOKEN | cut -d' ' -f1   # the hash, safe to show
pnpm secrets:import --scope products/os/production --dry-run   # then again without --dry-run
```

After the first deploy (step 4 creates the tables), insert the hash:

```sh
pnpm exec wrangler d1 execute stackra-registry --remote --command \
  "INSERT INTO issuer_tokens (hash, label, created_at) VALUES ('<sha256 hex>', 'os-billing', '$(date -u +%FT%T.000Z)')"
```

### 4. Deploy

Run "Deploy registry" on `main` (a `sha` input redeploys an earlier commit of main). It tests this member, then hands
over to `stackra deploy --env production --kind web --member registry`, Runway's `cloudflare-workers` provider, which
reads the `registry` entry of the root `runway.yaml`: it builds the member, puts the ids into the runner's
`wrangler.jsonc` (restored afterwards), applies the migrations (`wrangler d1 migrations apply stackra-registry
--remote`), deploys with the commit as the message and `REGISTRY_READ_ONLY`, sets `REGISTRY_SIGNING_KEY` through stdin,
and retries `/-/ping` and `/-/npm/v1/keys` for up to ten minutes until each answers 200 (the keys route only does once
the signing key is readable). Check by hand too:

```sh
curl -fsS https://npm.figentra.com/-/ping
curl -fsS https://npm.figentra.com/-/npm/v1/keys   # keytype ecdsa-sha2-nistp256, keyid SHA256:…
curl -fsS https://npm.stackra.figentra.com/-/ping   # the second host answers the same
```

### 5. Dry run, then publish `next`

Actions, "Release", Run workflow on `main`:

1. `dry_run` on: packs every published package through the `.pnpmfile.mjs` hook; nothing leaves the runner.
2. `prerelease` on, `packages` left at its default (the five presets), `dist_tag` `next`, `base_version` `0.1.0`.
   The `release` environment waits for the owner's approval. The job sets `0.1.0-next.<run number>` on the
   runner only (nothing is committed, tagged or pushed), builds them, and publishes each through its own OIDC
   exchange with `pnpm publish --provenance --tag next`. A re-run skips a version that is already there.

`@stackra/oxlint-config` has `@stackra/coding-standard` as a peer (`workspace:*`, which pnpm publish writes as that
package's own version, `0.0.0` today, when it is not in the filter). If the clean install below fails on that peer,
add `@stackra/coding-standard` to `packages` and run the prerelease again: both then carry the same `0.1.0-next.<n>`.

### 6. Install from a clean folder

```sh
mkdir /tmp/stackra-next && cd /tmp/stackra-next
printf '@stackra:registry=https://npm.figentra.com/\n' > .npmrc
pnpm init
pnpm add -D @stackra/oxlint-config@next @stackra/typescript-config@next @stackra/vitest-config@next \
  @stackra/tsdown-config@next @stackra/commitlint-config@next
pnpm view @stackra/oxlint-config dist-tags --registry https://npm.figentra.com/
```

Every package installs at `0.1.0-next.<n>`, `latest` is absent (no 0.1.0 yet), and `npm audit signatures` in that
folder verifies the registry signatures against `/-/npm/v1/keys`. Then the products move to `@stackra/*-config@next`
and drop their `packages/tooling` copies, one follow-up batch per product.

## Not here yet

- A link from each package's docs page to its browser page and back: the docs site generates no per-package page yet,
  so there is nowhere to put it (STA-1608 follow-up). The browser's fonts are named, not loaded (Geist and IBM Plex
  Sans Arabic show where installed), because the CSP allows no font request.
- A signed offline licence file for on-prem from the registry (ADR 0453 decision 15, `LICENCE_SIGNING_KEY`): the
  `keygen` driver of `@stackra/licensing` covers on-prem until it is built.
- Pruning old `licence_requests` receipts (they are small and kept).
- `@stackra/skills/contracts` (`StackraKind`, `StackraManifest`, `CatalogueItem`, `CataloguePage`): stackra-184. The
  same shapes live in `src/interfaces/` (`stackra-kind.type.ts`, `catalogue-item.interface.ts`, …) and
  `src/constants/stackra-kinds.constant.ts` until then.
- The Pulumi stack call of `registryWorker`: the D1 database and KV namespace are still created by hand (runbook
  step 1) until Runway's infra step (STA-1921).
