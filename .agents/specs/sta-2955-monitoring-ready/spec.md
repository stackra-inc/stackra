# Feature Specification: Monitor our own Workers and CI, ready to apply

**Feature Branch**: `figentra/sta-2955-monitoring-ready`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: leader (technical stop under the owner's delegation; change risk R2)

**Linear**: STA-2955

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: the production-readiness audit (batch WF, item WF.3): `runway.yaml` declares a few Better Stack monitors and
an unpublished status page, but nothing covers the docs, the install path or CI itself, and the 403 on the CI secrets
path on 30 Nov went unseen until a person looked. Declare every check, the CI heartbeats and the status page host so
the apply works the moment the Better Stack token exists (the owner's STA-1574), and add the scheduled workflows that
beat the heartbeats.

## Impact

- **Apps touched**: apps/docs (the monitoring runbook)
- **Services touched**: none
- **Packages touched**: @stackra/infra-observability, @stackra/runway (its root schema mirror)
- **Public contract change**: additive: root runway `observability.uptime[].keyword` and `.package`, `observability.heartbeats.workflows`; `ObservabilityPlan.workflowHeartbeats` and the uptime entry's `keyword` and `package`; the `./node` export `workflowHeartbeats`; the stack output `workflowHeartbeats.<secret>`. Existing runways keep their meaning.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: a heartbeat ping URL is a credential: it is a Pulumi secret output, stored by the owner in the sops scope `ci/build/heartbeats` and read by the workflows by name (ADR 0525); never in the runway, a workflow or a log. The install-path scenario reads the registry anonymously and holds no credential.
- **Secrets**: names only: `HEARTBEAT_URL_SECRETS_DECRYPT`, `HEARTBEAT_URL_CI_NIGHTLY`, `HEARTBEAT_URL_LATEST_INSTALLABLE` (root `secrets.ci`); values set by the owner after the first apply
- **ADR needed**: no (ADR 0184 decision 4 and ADR 0185 decision 1 cover heartbeats and Better Stack on-call; ADR 0525 the secrets path)
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: apps/docs/src/docs/runbooks/monitoring.mdx, .github/workflows/README.md, packages/infrastructure/infra-observability/README.md
- **Lane**: full
- **Change risk**: R2 (CI workflows; the apply stays a no-op until `OBSERVABILITY_ENABLED`)

## Discovery

- **Current behaviour**: on `origin/main` (9d4d5012f) `runway.yaml` lists three uptime checks (registry `/-/ping`,
  static `/`, turbo `/v8/artifacts/status` answering 401) and a status page with no host; no heartbeat watches CI, and
  `ci.yml` has no schedule (SRC-001).
- **Topology**: `apply-observability.yml` runs `packages/infrastructure/infra-observability/pulumi/main.mjs`, which
  plans the root runway with `observabilityPlan` and declares it with `observabilityStack` (SRC-002).
- **Dependencies**: `pulumi-better-uptime` 0.22.4 offers `keyword` and `playwright` monitor types and `Heartbeat`
  (SRC-003); the registry serves `/-/package/<name>/dist-tags`, the version manifest and the tarball anonymously (SRC-004).
- **Ownership**: release-operations.
- **Constraints already decided**: the apply applies nothing until `OBSERVABILITY_ENABLED` (STA-1573); CI reads secrets
  only through `secrets-decrypt` (ADR 0525).

### Sources

- **SRC-001**: `runway.yaml` and `.github/workflows/ci.yml` on `origin/main` (FR-001, FR-004, FR-006)
- **SRC-002**: `packages/infrastructure/infra-observability/pulumi/main.mjs` and `observability-stack.function.ts` (FR-003)
- **SRC-003**: `pulumi-better-uptime` 0.22.4 `bin/monitor.d.ts`, `bin/heartbeat.d.ts`; Better Stack's Playwright monitor docs (FR-002, FR-003)
- **SRC-004**: the live registry on 2026-11-30: `@stackra/cli` and `@stackra/app` `latest` 0.33.1, manifest and tarball 200 anonymously (FR-002, FR-005)

## Glossary

- **CI heartbeat**: a Better Stack heartbeat a scheduled workflow beats after it passes; a missed period plus grace opens an incident.
- **Install path**: the `latest` dist-tag, that version's manifest, then its tarball: what `npm install <name>` fetches.

## User Scenarios & Testing

### User Story 1 - A Worker that stops serving pages someone (Priority: P1)

The registry, docs, static and turbo-cache Workers are probed from outside, including the path an install takes.

**Independent Test**: `src/node/__tests__/core-monitoring.test.ts`, `uptime-monitors.function.test.ts`, `install-path-script.function.test.ts`.

**Acceptance Scenarios**:

1. **Given** the root runway, **When** it is planned, **Then** it holds the nine checks at their intervals.
2. **Given** a `package` entry, **When** the stack is declared, **Then** a Playwright monitor runs the install-path scenario, which fails naming the first step that does not answer.

### User Story 2 - A CI path that stops working pages someone (Priority: P1)

The daily secrets decrypt, the nightly `main` run and the 6-hourly install of `latest` each beat a heartbeat.

**Independent Test**: `core-monitoring.test.ts`, `workflow-heartbeats.function.test.ts`, `observability-plan.function.test.ts`.

**Acceptance Scenarios**:

1. **Given** the runway's `heartbeats.workflows`, **When** the stack is declared, **Then** one heartbeat per entry exists and its ping URL is a secret output keyed by the CI secret name.
2. **Given** a workflow named there, **Then** it runs on a schedule and reads its ping URL by name from `ci/build/heartbeats`, beating only while `HEARTBEATS_ENABLED` is `true`.

### Edge Cases

- **EC-01**: an uptime entry with two of status codes, keyword and package is refused, naming the second.
- **EC-02**: a CI heartbeat named twice, sharing a secret, or naming a secret `secrets.ci` does not list is refused.
- **EC-03**: before the owner's step the apply is a no-op and the scheduled decrypt does not run; `latest-installable` still checks and beats nothing.

## Requirements

### Functional Requirements

- **FR-001**: THE root runway SHALL declare uptime checks for registry `/-/ping` (30 s), `/-/npm/v1/keys` (5 min), the `@stackra/cli` install path (5 min), docs `/` and `/llms.txt` (1 min), static `/` and `/schemas/index.json` (1 min), static `/-/version` (5 min) and turbo `/v8/artifacts/status` answering 401 (1 min). Sources: SRC-001
- **FR-002**: AN uptime entry SHALL check one of expected status codes, a `keyword`, or a `package` whose `latest` installs from the registry at its URL. Sources: SRC-003, SRC-004
- **FR-003**: THE stack SHALL declare one Better Stack heartbeat per `observability.heartbeats.workflows` entry and export its ping URL as a secret under `workflowHeartbeats.<secret>`. Sources: SRC-002, SRC-003
- **FR-004**: THE status page SHALL use `status.stackra.figentra.com` and stay unpublished. Sources: SRC-001
- **FR-005**: `heartbeats.yml` SHALL decrypt `ci/build/turbo` daily and pack the `latest` `@stackra/cli` and `@stackra/app` every 6 hours, each beating its heartbeat after it passes. Sources: SRC-004
- **FR-006**: `ci.yml` SHALL run nightly on `main` and beat `ci-nightly` after the Quality Gate and the dependency scan pass. Sources: SRC-001

### Non-functional Requirements

- **NFR-001**: no ping URL SHALL appear in the repository; workflows read it by name through `secrets-decrypt`. Sources: SRC-002
- **NFR-002**: nothing SHALL beat or apply until the owner sets `HEARTBEATS_ENABLED` and `OBSERVABILITY_ENABLED`. Sources: SRC-001

## Acceptance criteria

- **AC-001**: WHEN the root runway is planned THE plan SHALL hold the FR-001 checks, the three CI heartbeats (24 h + 2 h, 24 h + 3 h, 6 h + 1 h) and the status page host.
- **AC-002**: IF an uptime entry names two checks THEN THE plan SHALL refuse it at that path.
- **AC-003**: IF a CI heartbeat's secret is not in `secrets.ci` THEN THE plan SHALL refuse it.
- **AC-004**: WHEN the install-path scenario meets a missing tarball THE scenario SHALL fail naming the tarball URL.

## Success Criteria

- **SC-001**: the tests fail with `uptime-monitors.function.ts`, `runway.yaml` and `ci.yml` reverted to `origin/main` and pass on this branch — verified by: unit (revert check)
- **SC-002**: the `latest-installable` step passes against the live registry on Linux — verified by: e2e (build box)

## Out of scope

- Creating the Better Stack account, tokens, the `ci/build/heartbeats` values, the figentra/infra grants and the DNS record: the owner's (STA-1574).
- Publishing the status page.

## Assumptions

- figentra/infra grants `heartbeats.yml` `ci/build/turbo` and `ci/build/heartbeats`, and `ci.yml` `ci/build/heartbeats`, before `HEARTBEATS_ENABLED` is set.

## Status history

- 2026-11-30 · — → Draft · spec author · written from the branch's diff and the audit item
- 2026-11-30 · Draft → Clarified · spec author · scope fixed by the item text and STA-2955's Done when
- 2026-11-30 · Clarified → Planned · Claude (STA-2955 session) · plan.md — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built on the branch, tasks ticked)
