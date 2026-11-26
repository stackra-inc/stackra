# Feature Specification: installs from the registry see a new version at once and are never rate-limited by the zone

**Feature Branch**: `figentra/sta-2154-registry-packument-rev`

**Created**: 2026-11-26

**Status**: Implementing

**Tier**: feature

**Approver**: CTO (technical stop; approval pending)

**Linear**: STA-2154, STA-1919 (readiness item 11.4; the 503 part, STA-2774, merged in pull request 1071)

**Linear project**: none

**Clarifications status**: complete

**Input**: Two faults broke installs from the Stackra registry (`npm.stackra.figentra.com`).

1. STA-2154: the registry Worker cached each rendered packument in Workers KV under `packument:<form>:<name>` and
   deleted both keys on a publish, a dist-tag write or a deprecation. KV is eventually consistent: other locations kept
   serving the old body for about a minute after the delete, and a read that missed KV and rendered from D1 just before
   the write could store the old body again after the delete, with no expiry. The first box install of each new Flow
   release failed with `ERR_PNPM_NO_MATCHING_VERSION`. A KV read or write that failed (KV allows one write per key per
   second) also failed the request with 500.
2. STA-1919: the figentra.com zone's coarse per-IP rate limit (`edge.rateLimit.perIp`, 600 per minute, which a Free
   zone holds as 100 per 10 seconds per address and data centre) matches every host, the registry included. One CI
   install fetches a packument and a tarball per package from one runner address, so it passed 100 requests in
   10 seconds and Cloudflare answered 429 (pay deploy-docs run 41341445019). The Worker itself has no rate limit.

### Sources

- `workers/registry/src/npm/packument-body.ts`, `packument-key.ts`, the removed `forget-packument.ts`
- `workers/registry/src/store/registry-store.ts`, `src/publish/put-package.ts`, `src/publish/write-dist-tag.ts`
- `packages/infrastructure/infra-cloudflare/src/node/functions/zone-edge.function.ts`, `rate-limit-for.function.ts`,
  `edge-schema.constant.ts`; `packages/developer/runway/src/core/constants/edge-section-schema.constant.ts`
- Cloudflare docs, read 2026-11-26: rate limiting rules' availability table ("Available fields in rule expression":
  Free "Path, Verified Bot"; `Host` from Pro); custom rules' availability (Free: 5 rules, "All except Log" actions);
  the skip options (custom rules can skip the `http_ratelimit` phase, no plan restriction stated)
- The figentra.com edge block in the figentra/figentra root runway (`rateLimit.perIp` 600 per 60 s, Free plan)
- ADR 0453 decisions 3, 5, 8 and 9 (KV holds caches; losing every key is harmless); ADR 0217 decision 2 (coarse edge
  limit, per-area limits in the pipeline); Cloudflare: KV is eventually consistent (about 60 s), one write per key per
  second, `expirationTtl` at least 60; a Free zone holds one rate-limiting rule with a 10-second window

## Impact

- **Apps touched**: workers/registry (`@figentra/worker-registry`, private: migration 0018, the KV key, a new var)
- **Services touched**: none
- **Packages touched**: packages/infrastructure/infra-cloudflare (schema key, new export `exemptHostsExpression`,
  `zoneEdge`), packages/developer/runway (closed `edge` block and its JSON Schema, with `tools/schemas` copy)
- **Public contract change**: yes, additive. `EdgePolicy.rateLimit.exemptHosts?: string[]`; the export
  `exemptHostsExpression(edge): string | null`; the runway key `edge.rateLimit.exemptHosts`. The registry's HTTP answers are
  unchanged; its D1 schema gains `packages.rev`
- **Cross-service events**: none
- **Tenancy and data**: none; `packages.rev` is a counter, no personal data
- **Secrets**: none
- **ADR needed**: no; this implements ADR 0453 decisions 3 and 8 (KV is a cache, D1 is the truth) and ADR 0217
  decision 2
- **New dependencies**: none
- **Deploy modes**: SaaS only (the registry and the Cloudflare zone); On-prem and Air-gapped unchanged
- **Licence tier**: free (MIT, this repo)
- **Docs to update**: workers/registry README (the new var), infra-cloudflare README (the edge block and the export
  table), the changeset
- **Lane**: full
- **Change risk**: R2 (the install path of every customer; a D1 migration applied by the registry deploy)

## Acceptance criteria

- **AC-001**: WHEN a packument is read, THE registry SHALL read the package row from D1 first and use the KV key `packument:<full|abbreviated>:<name>:<rev>`, where `rev` is the row's `packages.rev`.
- **AC-002**: WHEN a version row is written or deprecated or a dist-tag is set or moved or removed, THE registry database SHALL bump `packages.rev` in the same transaction (the triggers of migration 0018, whatever code writes), and SHALL leave it unchanged for a refused write or a read.
- **AC-003**: WHILE KV still holds a body cached before such a write (another location's copy or a racing miss that stored it after the write), THE registry SHALL show the write on the next packument read.
- **AC-004**: WHEN a packument is rendered on a miss, THE registry SHALL store it after the answer with `expirationTtl` = `REGISTRY_PACKUMENT_CACHE_SECONDS` (at least 60, 86400 by default), and a read SHALL never delete a key.
- **AC-008**: WHEN a version is published or deprecated or a dist-tag is set or removed, THE registry SHALL delete the package's two unversioned keys of the code before STA-2154 (`packument:<form>:<name>`) after the answer, and IF that delete fails, THEN THE registry SHALL keep the write's answer and log the failure's kind only.
- **AC-005**: IF a KV read or write fails, THEN THE registry SHALL answer from D1 and log the failure's kind only.
- **AC-006**: WHERE the root runway sets `edge.rateLimit.exemptHosts` and the zone has a rate limit, THE zone SHALL hold a custom rule (`http_request_firewall_custom`) with the action `skip`, `phases: ["http_ratelimit"]` and the expression `http.host in {...}` (sorted, once each), and the coarse per-IP rule SHALL keep the expression `true` on every plan (a Free zone's rate-limiting rule may test only the path and the verified-bot flag); without exempt hosts or without a rate limit, no such custom rule.
- **AC-007**: IF an exempt host is not a lower-case DNS host name, THEN THE runway parser SHALL fail naming `edge.rateLimit.exemptHosts.<index>`, so nothing else reaches the rule's expression.

## Compatibility and migration

- **D1**: migration 0018 adds `packages.rev INTEGER NOT NULL DEFAULT 0` and five triggers; the Workers deploy applies
  migrations before it uploads a version. Existing rows start at 0; their next write moves them on. The new code
  never reads the old `packument:<form>:<name>` keys (stored with no expiry), but the code before it does, so every
  write of the new code deletes the package's two unversioned keys after the answer (`forgetLegacyPackument`).
- **Rollback and rollout**: `deploy-registry.yml` can roll back by deploying an older commit of main, and a gradual
  rollout serves both versions for a while. A package written while the new version served has no unversioned key
  left, so the old version renders it from D1 on its next read instead of serving a body from before the write; a
  package not written since the deploy keeps the unversioned body the old code stored, which still matches D1. What
  remains is the old code's own window: KV's eventual consistency (about 60 s at other locations) after a delete,
  the fault this item fixes for the new code only. A failed delete is logged (`packument cache legacy delete
failed`); after a rollback, an operator who saw one deletes that package's two keys by hand
  (`wrangler kv key delete --binding CACHE --remote "packument:full:<name>"`, then `abbreviated`). The deletes stay until
  no rollback target reads the unversioned keys; removing them is a follow-up of STA-2154.
- **Registry deploy order**: the migration runs before the new version is uploaded. While the old version still serves
  (the 0% smoke and the rollout), its writes bump `rev` through the triggers too and delete its own unversioned keys,
  and the new version's writes delete them as well, so the old version's readers lose a written package's body on
  both versions' writes (within KV's propagation), and the new version's readers never read those keys.
- **Edge**: nothing changes until a runway sets `exemptHosts`. The figentra.com zone needs the owner's runway change
  (`exemptHosts: [npm.stackra.figentra.com]`, plus `registry.figentra.com` after STA-1733) and a `pulumi up`. The key
  adds the zone's `http_request_firewall_custom` entry point (one of the Free plan's five custom rules); a zone whose
  custom-rules entry point was made by hand imports it first, as for the other phases. Every `ZonePlan` (free, pro)
  can hold the skip rule, so no plan refuses the key.
- **Version bump**: minor for the fixed `@stackra/*` group (additive).

## Risks

- An exempt host has no coarse per-IP limit, and the skip covers the whole `http_ratelimit` phase on that host, a
  storefront's per-shopper rules included (so a storefront host is never exempted). The registry's reads are
  immutable or cached and its writes need a CI publish token; the WAF and bot settings still apply. A per-host limit
  needs a second rate-limiting rule (Pro plan).
- The skip rule relies on Cloudflare letting a Free zone's custom rule skip the rate-limit phase; the docs state no plan
  restriction. The `pulumi up` is the proof; if the API refused it, the deploy fails before any rule changes.
- One more D1 read on a KV hit (the package row), the cost the issue accepted for removing the stale window.
- Open packuments keep `public, max-age=60` (ADR 0453 decision 5); pnpm refetches metadata when a pinned version is
  missing, so this does not hold back an install of a new version (checked in STA-2154).

## Open questions

None.

## Status history

- 2026-11-26 → Clarified (causes read from the Worker, the zone ruleset code and the figentra.com edge block)
- 2026-11-26 → Planned (plan.md)
- 2026-11-26 → Tasked (tasks.md; built in the same branch)
- 2026-11-26 → Implementing
- 2026-11-26 → Implementing (review: the exempt hosts move to a custom skip rule, since a Free zone's rate-limiting
  rule cannot test `http.host`; writes drop the unversioned keys for a rollback, AC-008)
