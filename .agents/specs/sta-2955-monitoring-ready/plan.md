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

## Applicable standards

| Rule                           | How it is enforced                                             |
| ------------------------------ | -------------------------------------------------------------- |
| Workflows lint clean           | check: actionlint (with shellcheck) and zizmor in CI           |
| Tests in `__tests__/`          | check: the repository layout                                   |
| Runway schema copies identical | check: `checkRunwaySchemas` in `stackra validate --repository` |
| No secret values               | check: gitleaks (`pnpm secrets:scan`)                          |

## Design

- **P-001**: `OBSERVABILITY_SCHEMA` and runway's `OBSERVABILITY_SECTION_SCHEMA` accept `uptime[].keyword`, `uptime[].package` and `heartbeats.workflows`; the JSON schema copies match.
- **P-002**: `observabilityPlan` refuses a target with more than one check, and a CI heartbeat named twice, sharing a secret or naming a secret `secrets.ci` lacks.
- **P-003**: `uptimeMonitors` maps a keyword to `monitorType: keyword` and a package to `monitorType: playwright` with `installPathScript`.
- **P-004**: `workflowHeartbeats` declares the heartbeats and returns `pulumi.secret` URLs; `observabilityStack` exports them.
- **P-005**: the workflows decrypt the ping URL by name from `ci/build/heartbeats` and beat with `curl --fail` only while `HEARTBEATS_ENABLED` is `true`.

## Error handling

A refused runway names every path at once (`ObservabilityConfigInvalidError`). A failed check fails its job and does
not beat; a missing ping URL fails the beat step with an error naming the scope.

## Testing

Unit tests per function, the core runway test, and the revert check (SC-001). The pack step ran on the build box.

## Rollout

Merging changes nothing outside CI: the apply waits for `OBSERVABILITY_ENABLED`; the nightly beat and the scheduled
decrypt wait for `HEARTBEATS_ENABLED`. The owner's order is in the monitoring runbook.
