# Implementation Plan: `latest` moves only after a complete, installable release

**Spec**: `.agents/specs/sta-2938-release-closure/spec.md` · **Linear**: STA-2938 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2938-release-closure/spec.md`

## Summary

The publish script `runway-npm.yml` writes for changesets/action becomes staged: a closure preflight before any
publish, every version published under `staged`, the closure read back from the registry, an install smoke at the
release version, then the `latest` move package by package (never backwards) and a final smoke of `@latest`. A run
that stops anywhere before the move leaves `latest` on the last complete release; a re-run finishes it.

## Technical Context

- **Language**: bash in GitHub Actions YAML; Node test (`.mjs`)
- **Members**: .github/workflows, tools/scripts/**tests**, apps/docs
- **Testing**: `node --test tools/scripts/__tests__/runway-npm-workflow.test.mjs` (in `pnpm validate`), a fake registry over loopback HTTP, `pnpm` and `git` stubbed, real bash, curl and jq
- **Storage**: none
- **Runtime target**: GitHub Actions runner

## Key trade-off and research

- **Trade-off: a dist-tag move over a second job.** A separate job after the publish could check and report (STA-2705
  #1120 does), but `latest` would already be wrong for users. Publishing under `staged` and moving `latest` last makes
  the bad state unreachable; the cost is one dist-tag write and one token exchange per package.
- **Trade-off: the logic stays in the provider.** `runway-npm.yml` is a public reusable workflow and runs in the
  caller's checkout, so it cannot call a script of this repository; the script is bash in the workflow, tested by
  extracting it.
- **Research**: `put-package.ts` keeps `latest` when the publish offers another tag; `write-dist-tag.ts` accepts the
  same publish token; pnpm 12 installs a minutes-old version only with `minimum-release-age=0`.

## Applicable standards

| Rule                  | How it is enforced                                   |
| --------------------- | ---------------------------------------------------- |
| Workflows lint clean  | check: actionlint (with shellcheck) and zizmor in CI |
| Tests in `__tests__/` | check: the repository layout                         |
| Only CI publishes     | check: the registry's publisher rows (unchanged)     |

## Constitution Check

| Law                                   | Result | Note                                   |
| ------------------------------------- | ------ | -------------------------------------- |
| Boundaries (tier direction, ADR 0003) | N/A    | no import                              |
| Secrets (ADR 0009)                    | PASS   | no secret; per-package OIDC token only |
| Security                              | PASS   | smoke runs with scripts off, own HOME  |
| HTTP and events                       | N/A    | none                                   |
| Tenancy                               | N/A    | none                                   |
| Delegation                            | PASS   | not delegated                          |
| Not built yet (ADR 0011)              | PASS   | nothing rejected used                  |
| Test placement (ADR 0022)             | PASS   | `tools/scripts/__tests__/`             |
| Versions and catalogs                 | PASS   | no dependency added                    |
| Deploy modes (ADR 0076)               | PASS   | same in all three                      |
| Licence tier (ADR 0077)               | PASS   | free, MIT                              |
| Docs and ADRs                         | PASS   | release runbook and workflows README   |

## Correctness properties

- **P-001**: no `pnpm publish` runs without `--tag staged` — Validates: FR-002
- **P-002**: `latest` of any package moves only in a run whose closure check and release-version smoke passed — Validates: FR-003, FR-004, FR-005
- **P-003**: `latest` never moves to a lower version — Validates: FR-004
- **P-004**: a refused preflight publishes nothing — Validates: FR-001

## Architecture overview

```mermaid
flowchart TD
  pre["1 preflight: no private or missing internal dependency"] -->|refused| stop["exit 1, nothing published"]
  pre --> pub["2 publish each new version under staged"]
  pub --> closure["3 closure read back from the registry"]
  closure -->|missing| keep["exit 1, latest unchanged"]
  closure --> smoke["4 install smoke at the release version"]
  smoke -->|fails| keep
  smoke --> move["5 move latest, drop staged"]
  move --> latest["6 install smoke of @latest"]
```

## Components and responsibilities

### C1 The publish script

**Responsibility**: all-or-nothing `latest` · **Location**: `.github/workflows/runway-npm.yml` (Registry step)

```text
.github/workflows/
├── runway-npm.yml   (changed: input install-smoke, staged publish, closure, smoke, latest move)
├── release.yml      (changed: install-smoke "@stackra/app @stackra/cli")
└── README.md        (changed)
```

```ts
// runway-npm.yml, workflow_call input (YAML shown as its TypeScript shape)
type RunwayNpmInputs = {
  /** Public workspace package names installed after the publish; "" runs no smoke. */
  "install-smoke"?: string;
};
```

**Failure modes**: preflight refusal (nothing published); a publish failure (`latest` unchanged); closure or smoke
failure (`latest` unchanged); `@latest` smoke failure after the move (an incident, the run is red).

### C2 Tests and docs

```text
tools/scripts/__tests__/runway-npm-workflow.test.mjs   (new)
apps/docs/src/docs/runbooks/release.mdx                (changed)
```

## Deploy modes

| Mode       | Behaviour    |
| ---------- | ------------ |
| SaaS       | as described |
| On-prem    | same         |
| Air-gapped | same         |
