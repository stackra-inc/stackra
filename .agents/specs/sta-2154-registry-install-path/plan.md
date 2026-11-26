# Implementation Plan: installs from the registry see a new version at once and are never rate-limited by the zone

**Spec**: `.agents/specs/sta-2154-registry-install-path/spec.md` · **Linear**: STA-2154, STA-1919 · **Date**: 2026-11-26

**Input**: Feature specification from `.agents/specs/sta-2154-registry-install-path/spec.md`

## Summary

The registry keys each cached packument by the package revision, which D1 triggers bump with every change a packument
shows; it reads the row from D1 first, stores a render after the answer with a TTL, and treats KV failures as misses.
The Cloudflare edge gains `edge.rateLimit.exemptHosts`, which the zone's one coarse per-IP rule leaves out.

## Technical Context

- **Language**: TypeScript (ESM); SQL (D1 / SQLite)
- **Members**: `workers/registry`, `packages/infrastructure/infra-cloudflare`, `packages/developer/runway`, `tools/schemas`
- **Testing**: vitest in `src/**/__tests__/`; the registry's D1 is node:sqlite with the real migrations; the zone edge
  under Pulumi mocks; a local `wrangler dev` (workerd D1 and KV) for the end-to-end proof
- **Storage**: D1 `packages.rev` and five triggers (migration 0018); KV keys `packument:<form>:<name>:<rev>` with a TTL
- **Runtime target**: the `stackra-registry` Worker; the figentra.com zone's `http_ratelimit` ruleset

## Constitution Check

| Law                                   | Result | Note                                                                                |
| ------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | core gains a pure function; Pulumi stays in `./node`; the Worker imports no `node:` |
| Secrets (ADR 0009)                    | PASS   | none added; the local proof used a throwaway key, removed after the run             |
| Security                              | PASS   | exempt hosts are checked DNS names, so the rule expression carries nothing else     |
| HTTP and events                       | PASS   | no route or header changes                                                          |
| Tenancy                               | N/A    | no tenant data                                                                      |
| Delegation                            | PASS   | Claude builds; the CTO and an independent reviewer read                             |
| Not built yet (ADR 0011)              | N/A    | everything named here is built in this branch                                       |
| Test placement (ADR 0022)             | PASS   | every new test is in `__tests__/`                                                   |
| Versions and catalogs                 | PASS   | a minor changeset for `@stackra/infra-cloudflare` and `@stackra/runway`             |
| Deploy modes (ADR 0076)               | PASS   | SaaS only                                                                           |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                                           |
| Docs and ADRs                         | PASS   | READMEs and the changeset; implements ADR 0453 and ADR 0217                         |

## Deploy modes

| Mode       | Behaviour                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------- |
| SaaS       | the registry serves a new version at once; exempt hosts skip the zone's coarse per-IP limit |
| On-prem    | unchanged                                                                                   |
| Air-gapped | unchanged                                                                                   |

## Correctness properties

- **P-001**: a packument read gets the row first and asks KV only for `packument:<form>:<name>:<rev>` — Validates: AC-001
- **P-002**: every version insert, deprecation change and dist-tag insert, update or delete moves `rev` forward in its transaction; a refused write, a repeated deprecation and a read do not — Validates: AC-002
- **P-003**: with every pre-write KV body put back after a publish, a dist-tag write or removal, or a deprecation, the next read shows the write, in both forms — Validates: AC-003
- **P-004**: a miss calls `get` then a deferred `put` with `{ expirationTtl }` from the setting; a read calls no `delete` — Validates: AC-004
- **P-005**: with KV `get` and `put` rejecting, the read answers 200 from D1 and the deferred task settles — Validates: AC-005
- **P-006**: `exemptHostsExpression` is null without exempt hosts and `http.host in {...}` (sorted, unique) with them; on Free and Pro `zoneEdge` keeps the per-IP rule's expression `true` and adds a `http_request_firewall_custom` rule `skip` with `phases: ["http_ratelimit"]` and that expression; none without exempt hosts or a rate limit — Validates: AC-006
- **P-008**: with the unversioned keys of two packages stored, a publish, a dist-tag set or removal, or a deprecation of one package leaves neither of its keys and keeps the other package's; with KV `delete` rejecting, the publish answers 201, the failure is logged by kind and the next read shows the version — Validates: AC-008
- **P-007**: a quoted, upper-case, single-label or wildcard host fails `parseRunway` at `edge.rateLimit.exemptHosts.<i>` — Validates: AC-007

## Architecture overview

Read: `handlePackument` → `gate` → `packumentBody`: D1 `packages` row → KV `get` at the row's revision → on a miss,
versions and dist-tags from D1, render, `defer(put with TTL)`. Write: the publish, dist-tag and deprecate paths keep
their batches; the triggers bump `rev` inside them, and `forgetLegacyPackument` defers the delete of the package's
two unversioned keys. Edge: `zoneEdge` → `rateLimitFor` (window and count) → one `http_ratelimit` rule matching
`true`; `exemptHostsExpression` (which hosts) → one `http_request_firewall_custom` rule that skips that phase.

## Components and responsibilities

- Migration 0018: `packages.rev` and its five triggers.
- `packumentKey(name, abbreviated, rev)`, `packumentBody`: the revision key, D1 first, KV failures as misses.
- `forgetLegacyPackument(deps, name)`: the deferred delete of the pre-STA-2154 keys after each write;
  `logCacheFailure`: the shared log line.
- `readSettings`, `RegistrySettings.packumentCacheSeconds`, `REGISTRY_PACKUMENT_CACHE_SECONDS` (at least 60).
- `EDGE_SCHEMA.rateLimit.exemptHosts`, `exemptHostsExpression`, `zoneEdge`; the runway mirror and its JSON Schema.

## Files and folders

```text
.changeset/edge-rate-limit-exempt-hosts.md
workers/registry/migrations/0018_packument_rev.sql
workers/registry/README.md
workers/registry/wrangler.jsonc
workers/registry/src/npm/packument-body.ts
workers/registry/src/npm/packument-key.ts
workers/registry/src/npm/forget-packument.ts (removed)
workers/registry/src/npm/forget-legacy-packument.ts
workers/registry/src/npm/log-cache-failure.ts
workers/registry/src/publish/put-package.ts
workers/registry/src/publish/write-dist-tag.ts
workers/registry/src/store/registry-store.ts
workers/registry/src/interfaces/kv-namespace.interface.ts
workers/registry/src/interfaces/package-row.interface.ts
workers/registry/src/interfaces/registry-settings.interface.ts
workers/registry/src/settings/read-settings.ts
workers/registry/src/__tests__/fixtures/memory-bindings.fixture.ts
workers/registry/src/__tests__/fixtures/registry.fixture.ts
workers/registry/src/npm/__tests__/packument-cache.test.ts
workers/registry/src/http/__tests__/handle-request.test.ts
packages/infrastructure/infra-cloudflare/README.md
packages/infrastructure/infra-cloudflare/src/core/index.ts
packages/infrastructure/infra-cloudflare/src/core/constants/edge-schema.constant.ts
packages/infrastructure/infra-cloudflare/src/core/functions/exempt-hosts-expression.function.ts
packages/infrastructure/infra-cloudflare/src/core/functions/rate-limit-expression.function.ts (removed, renamed)
packages/infrastructure/infra-cloudflare/src/core/functions/__tests__/rate-limit-expression.function.test.ts (removed, renamed)
packages/infrastructure/infra-cloudflare/src/node/functions/zone-edge.function.ts
packages/infrastructure/infra-cloudflare/src/**/__tests__/ (the tests)
packages/developer/runway/src/core/constants/edge-section-schema.constant.ts
packages/developer/runway/schema/root.json
packages/developer/runway/src/core/functions/__tests__/parse-runway.function.test.ts
tools/schemas/runway-root.schema.json
```

## Data models and migrations

`packages.rev INTEGER NOT NULL DEFAULT 0`; triggers `packages_rev_version_insert`, `packages_rev_version_deprecate`
(only when `deprecated` changes), `packages_rev_tag_insert`, `packages_rev_tag_update`, `packages_rev_tag_delete`.

## Contracts

- `@stackra/infra-cloudflare`: `EdgePolicy.rateLimit.exemptHosts?: string[]`; new export `exemptHostsExpression(edge): string | null`.
- `@stackra/runway`: root runway key `edge.rateLimit.exemptHosts` (array of lower-case host names), in the zod schema and
  `schema/root.json`.
- Registry: the var `REGISTRY_PACKUMENT_CACHE_SECONDS`; HTTP unchanged.

## Error handling

A KV read failure renders from D1; a KV write failure is logged by kind (no key value or token) and dropped. An invalid
exempt host fails the runway parse naming its path.

## Security and tenancy

The rule expression only ever carries host names matched by a strict DNS pattern. An exempt host loses only the coarse
per-IP limit: the managed WAF and bot settings still apply, and the registry's writes need a CI publish token.

## Testing strategy

- AC-001 to AC-005: `src/npm/__tests__/packument-cache.test.ts` and `handle-request.test.ts` (revert check: every cache
  test fails on main's code).
- AC-002 on real D1: `wrangler d1 migrations apply --local` and trigger checks; end to end with `wrangler dev`.
- AC-006: `exempt-hosts-expression.function.test.ts`, `zone-edge.function.test.ts` (fails on main's `zoneEdge`
  and on the first review's `not (http.host in {...})` rule).
- AC-008: `packument-cache.test.ts` (fails with `forgetLegacyPackument` a no-op).
- AC-007: `exempt-hosts-expression.function.test.ts`, `parse-runway.function.test.ts`, the JSON Schema parity test.

## Rollout

Merge, then the registry deploy (waits on STA-2786's proof and a deploy path) applies 0018 and serves revision keys. The
owner adds `exemptHosts` to the figentra.com edge block in figentra/figentra and runs `pulumi up` once the infra stack
takes the new `@stackra/infra-cloudflare`.

## Delegation and risk plan

Claude builds; the CTO and an independent reviewer read. R2. Route `spec-task`.

## ADRs

ADR 0453 decisions 3, 5, 7 and 8 (implemented); ADR 0217 decision 2 (implemented).

## Docs

The registry and infra-cloudflare READMEs and the changeset.

## Complexity tracking

none
