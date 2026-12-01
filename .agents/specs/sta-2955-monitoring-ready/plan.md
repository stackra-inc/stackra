# Implementation Plan: Monitor our own Workers and CI, ready to apply

**Spec**: `.agents/specs/sta-2955-monitoring-ready/spec.md` · **Linear**: STA-2955 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2955-monitoring-ready/spec.md`

## Summary

`@stackra/infra-observability` learns two uptime checks beside status codes (a keyword, and a `package` whose install
path a Playwright scenario walks) and the CI heartbeats (`observability.heartbeats.workflows`), each declared as a
Better Stack heartbeat with its ping URL a secret output named after the CI secret that will hold it. The root
`runway.yaml` declares the nine checks, the three CI heartbeats and the status page host. `heartbeats.yml` (new) and a
nightly schedule on `ci.yml` beat them, reading the ping URLs by name through `secrets-decrypt`.

## Technical Context

- **Language**: TypeScript (zod, Pulumi), GitHub Actions YAML
- **Members**: packages/infrastructure/infra-observability, packages/developer/runway, .github/workflows, apps/docs
- **Testing**: vitest unit tests under Pulumi mocks; the install-path scenario run against a stand-in `request`; the root runway and workflows read by `core-monitoring.test.ts`
- **Storage**: none
- **Runtime target**: Better Stack (via Pulumi), GitHub Actions runner

## Key trade-off and research

- **Trade-off: a Playwright scenario over a keyword check for the install path.** A keyword check on the dist-tags
  route proves the registry answers, not that the version it names can be fetched; the scenario follows the same three
  requests npm makes, so a `latest` pointing at a missing tarball pages.
- **Trade-off: one workflow for two heartbeats.** `heartbeats.yml` holds both scheduled checks, so figentra/infra
  grants one more caller principal, not two; each job is selected by its cron.
- **Trade-off: the nightly beat waits on the required jobs only.** The mobile job can fail on the Uniwind licence quota
  alone, which is not an outage of `main`.
- **Research**: `pulumi-better-uptime` 0.22.4 offers `keyword` and `playwright` monitor types and `Heartbeat`
  (SRC-003); the registry serves the dist-tags route, the version manifest and the tarball anonymously (SRC-004).

## Applicable standards

| Rule                           | How it is enforced                                             |
| ------------------------------ | -------------------------------------------------------------- |
| Workflows lint clean           | check: actionlint (with shellcheck) and zizmor in CI           |
| Tests in `__tests__/`          | check: the repository layout                                   |
| Runway schema copies identical | check: `checkRunwaySchemas` in `stackra validate --repository` |
| No secret values               | check: gitleaks (`pnpm secrets:scan`)                          |

## Constitution Check

| Law                                   | Result | Note                                                                    |
| ------------------------------------- | ------ | ----------------------------------------------------------------------- |
| Boundaries (tier direction, ADR 0003) | PASS   | infra-observability imports only its own core and Pulumi                |
| Secrets (ADR 0009)                    | PASS   | names only; ping URLs are Pulumi secret outputs, read via ADR 0525      |
| Security                              | PASS   | each job asks for its own permissions; the registry is read anonymously |
| HTTP and events                       | N/A    | none                                                                    |
| Tenancy                               | N/A    | none                                                                    |
| Delegation                            | PASS   | not delegated                                                           |
| Not built yet (ADR 0011)              | PASS   | nothing rejected used                                                   |
| Test placement (ADR 0022)             | PASS   | `__tests__/` beside each function                                       |
| Versions and catalogs                 | PASS   | no dependency added                                                     |
| Deploy modes (ADR 0076)               | PASS   | same in all three                                                       |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                               |
| Docs and ADRs                         | PASS   | monitoring runbook, workflows README, package README; no new ADR        |

## Correctness properties

- **P-001**: `OBSERVABILITY_SCHEMA` and runway's `OBSERVABILITY_SECTION_SCHEMA` accept `uptime[].keyword`, `uptime[].package` and `heartbeats.workflows`; the JSON schema copies match — Validates: FR-002, FR-003
- **P-002**: `observabilityPlan` refuses a target with more than one check, and a CI heartbeat named twice, sharing a secret or naming a secret `secrets.ci` lacks — Validates: FR-002, FR-003
- **P-003**: `uptimeMonitors` maps a keyword to `monitorType: keyword` and a package to `monitorType: playwright` with `installPathScript` — Validates: FR-002
- **P-004**: `workflowHeartbeats` declares the heartbeats and returns `pulumi.secret` URLs; `observabilityStack` exports them — Validates: FR-003, NFR-001
- **P-005**: the workflows decrypt the ping URL by name from `ci/build/heartbeats` and beat with `curl --fail` only while `HEARTBEATS_ENABLED` is `true` — Validates: FR-005, FR-006, NFR-001, NFR-002
- **P-006**: the root runway plans to the FR-001 checks at their intervals, the three CI heartbeats and the status page host `status.stackra.figentra.com`, unpublished — Validates: FR-001, FR-004

## Architecture overview

```mermaid
flowchart TD
  runway["runway.yaml observability"] --> plan["observabilityPlan (core)"]
  plan --> stack["observabilityStack (node, Pulumi)"]
  stack --> uptime["uptimeMonitors: status, keyword, playwright install path"]
  stack --> hb["workflowHeartbeats: one Better Stack heartbeat per CI workflow"]
  stack --> status["statusPage: status.stackra.figentra.com, unpublished"]
  hb -->|secret output workflowHeartbeats.SECRET| owner["owner stores in ci/build/heartbeats"]
  owner --> wf["heartbeats.yml, ci.yml nightly"]
  wf -->|passes, HEARTBEATS_ENABLED| beat["curl --fail ping URL"]
```

## Components and responsibilities

- C1 the schemas (`packages/infrastructure/infra-observability/src/core/constants/observability-schema.constant.ts`,
  `packages/developer/runway/src/core/constants/observability-section-schema.constant.ts`, `packages/developer/runway/schema/root.json`,
  `tools/schemas/runway-root.schema.json`): accept `keyword`, `package` and `heartbeats.workflows`.
- C2 the plan (`observability-plan.function.ts`, `observability-plan.type.ts`): one check per uptime entry; CI
  heartbeats unique by name and secret, each secret listed in `secrets.ci`.
- C3 the monitors (`uptime-monitors.function.ts`, `install-path-script.function.ts`): keyword and Playwright monitor
  types; the scenario walks dist-tag, manifest and tarball and fails naming the first step that does not answer.
- C4 the CI heartbeats (`workflow-heartbeats.function.ts`, `observability-stack.function.ts`, `pulumi/main.mjs`): one
  heartbeat per entry, ping URL a Pulumi secret exported under `workflowHeartbeats.<secret>`.
- C5 the workflows (`.github/workflows/heartbeats.yml`, `.github/workflows/ci.yml`,
  `.github/workflows/apply-observability.yml`): scheduled checks that beat after they pass.
- C6 the root runway (`runway.yaml`): the nine checks, the three CI heartbeats, the status page host, the secret names.
- C7 the docs (`apps/docs/src/docs/runbooks/monitoring.mdx`, `.github/workflows/README.md`, the package README).

```ts
// C2: the plan's new fields (observability-plan.type.ts).
type WorkflowHeartbeat = {
  readonly name: string; // kebab-case, unique
  readonly workflow: string; // the workflow file that beats it
  readonly periodSeconds: number;
  readonly graceSeconds: number;
  readonly secret: string; // the CI secret in root `secrets.ci` holding the ping URL
};
type UptimeCheckAdditions = {
  readonly keyword: string | null; // text the body must contain
  readonly package: string | null; // an npm package whose `latest` must install from the registry at `url`
};
```

## Files and folders

```text
runway.yaml                                                              (changed)
.changeset/monitoring-ready-ci-heartbeats.md                             (new)
.github/workflows/
├── heartbeats.yml                                                       (new)
├── ci.yml                                                               (changed)
├── apply-observability.yml                                              (changed)
└── README.md                                                            (changed)
apps/docs/src/docs/runbooks/monitoring.mdx                               (changed)
tools/schemas/runway-root.schema.json                                    (changed)
packages/developer/runway/
├── schema/root.json                                                     (changed)
└── src/core/constants/observability-section-schema.constant.ts          (changed)
packages/infrastructure/infra-observability/
├── README.md                                                            (changed)
├── pulumi/main.mjs                                                      (changed)
└── src/
    ├── core/
    │   ├── constants/observability-schema.constant.ts                   (changed)
    │   ├── functions/install-path-script.function.ts                    (new)
    │   ├── functions/observability-plan.function.ts                     (changed)
    │   ├── functions/__tests__/install-path-script.function.test.ts     (new)
    │   ├── functions/__tests__/observability-plan.function.test.ts      (changed)
    │   └── types/observability-plan.type.ts                             (changed)
    └── node/
        ├── index.ts                                                     (changed)
        ├── __tests__/core-monitoring.test.ts                            (new)
        ├── __tests__/index.test.ts                                      (changed)
        ├── functions/observability-stack.function.ts                    (changed)
        ├── functions/uptime-monitors.function.ts                        (changed)
        ├── functions/workflow-heartbeats.function.ts                    (new)
        ├── functions/__tests__/observability-stack.function.test.ts     (changed)
        ├── functions/__tests__/uptime-monitors.function.test.ts         (changed)
        └── functions/__tests__/workflow-heartbeats.function.test.ts     (new)
.agents/specs/sta-2955-monitoring-ready/                                 (new)
```

- `runway.yaml`
- `.github/workflows/heartbeats.yml`
- `.github/workflows/ci.yml`
- `packages/infrastructure/infra-observability/src/node/functions/workflow-heartbeats.function.ts`
- `packages/infrastructure/infra-observability/src/core/functions/install-path-script.function.ts`

## Data models and migrations

none

## Contracts

- Root runway (additive): `observability.uptime[].keyword` and `.package`; `observability.heartbeats.workflows[]`
  (`name`, `workflow`, `periodSeconds`, `graceSeconds`, `secret`). Existing runways keep their meaning.
- `ObservabilityPlan.workflowHeartbeats` and the uptime entry's `keyword` and `package` (additive).
- `./node` export `workflowHeartbeats`; the stack output `workflowHeartbeats.<secret>` (a Pulumi secret).
- CI secret names in root `secrets.ci`: `HEARTBEAT_URL_SECRETS_DECRYPT`, `HEARTBEAT_URL_CI_NIGHTLY`,
  `HEARTBEAT_URL_LATEST_INSTALLABLE`; values in the sops scope `ci/build/heartbeats`, set by the owner.
- Repository variable `HEARTBEATS_ENABLED` (`true` to beat), beside the existing `OBSERVABILITY_ENABLED`.

## Error handling

A refused runway names every path at once (`ObservabilityConfigInvalidError`). A failed check fails its job and does
not beat; a missing ping URL fails the beat step with an error naming the scope.

## Security and tenancy

A ping URL is a credential: a Pulumi secret output, stored by the owner in `ci/build/heartbeats` and read by the
workflows by name through `secrets-decrypt` (ADR 0525); never in the runway, a workflow or a log. Each job asks only
for `contents: read` and `id-token: write`. The install-path scenario reads the registry anonymously. No tenancy.

## Testing strategy

- AC-001, FR-001, FR-004 (P-006): `src/node/__tests__/core-monitoring.test.ts` plans the root runway and reads the
  workflows.
- AC-002, AC-003 (P-001, P-002): `observability-plan.function.test.ts`.
- AC-004 (P-003): `install-path-script.function.test.ts` against a stand-in `request`; `uptime-monitors.function.test.ts`.
- FR-003 (P-004): `workflow-heartbeats.function.test.ts`, `observability-stack.function.test.ts`.
- SC-001: revert check with `uptime-monitors.function.ts`, `runway.yaml` and `ci.yml` of `origin/main`.
- SC-002 (e2e, build box): the `latest-installable` step against the live registry on Linux.

## Rollout

Merging changes nothing outside CI: the apply waits for `OBSERVABILITY_ENABLED`; the nightly beat and the scheduled
decrypt wait for `HEARTBEATS_ENABLED`. The owner's order is in the monitoring runbook.

## Delegation and risk plan

One session, one branch in core. Change risk R2 (CI workflows): leader approval of the plan. The owner's Better Stack
step is STA-1574.

## ADRs

ADR 0184 (decision 4), ADR 0185 (decision 1), ADR 0525, ADR 0019, ADR 0502: all Accepted.

## Docs

`apps/docs/src/docs/runbooks/monitoring.mdx`, `.github/workflows/README.md`,
`packages/infrastructure/infra-observability/README.md`.

## Deploy modes

| Mode       | Behaviour    |
| ---------- | ------------ |
| SaaS       | as described |
| On-prem    | same         |
| Air-gapped | same         |

## Complexity tracking

none
