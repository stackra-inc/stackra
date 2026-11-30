# Feature Specification: `latest` moves only after a complete, installable release

**Feature Branch**: `figentra/sta-2938-release-closure`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: leader (technical stop under the owner's delegation; change risk R2)

**Linear**: STA-2938

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: the production-readiness audit (batch WC, item WC.3) found that `latest` on the Stackra registry is not
installable: `@stackra/app` and `@stackra/cli` 0.33.1 depend on csp, identity, settings and others at 0.33.1, which
were never published (only 0.33.0 exists). Every new install of `latest` fails with `ERR_PNPM_NO_MATCHING_VERSION`.
The release pipeline must refuse to publish or tag `latest` while an internal dependency version is missing, and an
install smoke of `latest` must run after each release.

## Impact

- **Apps touched**: apps/docs (the release runbook)
- **Services touched**: none
- **Packages touched**: none (workflows and a test under tools/scripts)
- **Public contract change**: additive: the public reusable workflow `runway-npm.yml` gains the input `install-smoke` (default empty). Behaviour: its publish now publishes under the `staged` dist-tag and moves `latest` itself after the closure check and the install smoke.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: the dist-tag move uses the same per-package OIDC-exchanged publish token as the publish (ADR 0453 decision 6); no new credential, no long-lived token; the smoke consumer runs with scripts off and its own HOME, so the runner's `~/.npmrc` token reference is never read
- **Secrets**: none
- **ADR needed**: no (ADR 0453 decisions 6 and 7 cover the token and immutable versions; ADR 0177 PK5 the one fixed version)
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: apps/docs/src/docs/runbooks/release.mdx, .github/workflows/README.md
- **Lane**: full
- **Change risk**: R2 (release workflow)

## Discovery

- **Current behaviour**: on `origin/main` (a652bc60a) the publish script publishes each public package with a plain
  `pnpm publish`, which tags it `latest` at once, in `pnpm -r ls` order. Run 43062740924 (the 0.33.1 merge) published
  99 packages, then the registry request for `@stackra/consent` failed, `set -e` stopped the loop, and `latest` of
  every package already published (app and cli among them) named a version whose dependencies answer 404 (SRC-001,
  SRC-002).
- **Topology**: `release.yml` calls `runway-npm.yml`; changesets/action runs `registry-publish.sh`, written by the
  Registry step, as its publish script (SRC-003).
- **Dependencies**: the registry worker keeps `latest` when a publish offers another dist-tag, and serves
  `PUT`/`DELETE /-/package/<name>/dist-tags/<tag>` under the same publish token (SRC-004).
- **Ownership**: release-operations; the version PR (#1105) is opened by the workflow and merged by the owner, whose
  approval of the `release` environment starts the publish (ADR 0468).
- **Constraints already decided**: versions are immutable (ADR 0453 decision 7); one fixed version for `@stackra/*`
  (ADR 0177 PK5); only CI publishes.

### Sources

- **SRC-001**: the registry on 2026-11-30: `@stackra/app` dist-tags `latest: 0.33.1`, dependencies `@stackra/csp`, `@stackra/identity`, `@stackra/settings` at `0.33.1`; those packages list `latest: 0.33.0` and have no 0.33.1 (FR-001, FR-003)
- **SRC-002**: the failed log of Release run 43062740924 ("Publish command exited with code 1, but some packages were published") (FR-002, FR-004)
- **SRC-003**: `.github/workflows/release.yml` and `runway-npm.yml` on `origin/main` (FR-001 to FR-006)
- **SRC-004**: `workers/registry/src/publish/put-package.ts` and `write-dist-tag.ts` on `origin/main` (FR-002, FR-004)

## Glossary

- **Release**: every public workspace package at its workspace version (one fixed version, ADR 0177 PK5).
- **Closure**: every public package of the release on the registry at its version, and every workspace dependency each published manifest pins exactly also on the registry.
- **`staged`**: the dist-tag a release publishes under until `latest` moves.

## User Scenarios & Testing

### User Story 1 - A new user installs `latest` (Priority: P1)

Someone who runs `pnpm add @stackra/app` (or `stackra new`) gets a release whose every dependency exists.

**Why this priority**: today every new install of `latest` fails.

**Independent Test**: `tools/scripts/__tests__/runway-npm-workflow.test.mjs`.

**Acceptance Scenarios**:

1. **Given** a complete release, **When** the publish script runs, **Then** each package is published under `staged`, `latest` moves to the release and `staged` is removed.
2. **Given** a publish that fails part way (0.33.1), **When** the run stops, **Then** `latest` of every package stays on the last complete release; **When** it is re-run, **Then** it publishes the rest, emits a git-tag event for every version of the release (those the stopped run published too) and moves `latest`.

### User Story 2 - A broken release is refused (Priority: P1)

A release that would publish a package depending on something never published is refused before anything goes out.

**Independent Test**: `runway-npm-workflow.test.mjs`.

**Acceptance Scenarios**:

1. **Given** a public package that depends on a private workspace package, **When** the script runs, **Then** it refuses and publishes nothing.
2. **Given** an exact internal pin neither in the release nor on the registry, **When** the script runs, **Then** it refuses and publishes nothing.

### User Story 3 - `latest` is proven installable (Priority: P1)

After the release, a throwaway consumer installs `@stackra/app` and `@stackra/cli` from the registry.

**Independent Test**: `runway-npm-workflow.test.mjs`; the smoke function against the real registry on the build box.

**Acceptance Scenarios**:

1. **Given** a complete release, **When** the smoke installs the release versions and then `@latest`, **Then** both pass.
2. **Given** a release whose install fails, **When** the smoke runs before the move, **Then** `latest` does not move and the run fails.

### Edge Cases

- **EC-01**: a registry `latest` above the release (a re-run of an older release) is never moved backwards; `staged` is still removed.
- **EC-02**: an `install-smoke` name that is not a public workspace package fails the run before `latest` moves.
- **EC-03**: a brand-new package has no `latest` until the move sets it.
- **EC-04**: a run that stops after publishing (closure check, install smoke, `latest` move) pushes no tags; its re-run tags every version on the registry whose tag origin lacks, and skips a version whose tag origin has with no event.

## Requirements

### Functional Requirements

- **FR-001**: THE publish script SHALL refuse, before publishing anything, a public package that depends (dependencies, optionalDependencies, peerDependencies) on a private workspace package, or pins a workspace package exactly at a version the release does not publish and the registry does not have. Sources: SRC-001, SRC-003
- **FR-002**: THE publish script SHALL publish every version under the `staged` dist-tag, never `latest`. Sources: SRC-002, SRC-004
- **FR-003**: THE publish script SHALL read the release back from the registry and fail, without moving `latest`, when a public package's version or an exact workspace dependency its published manifest pins is missing. Sources: SRC-001
- **FR-004**: THE publish script SHALL move `latest` of each package to the release only after FR-003 and FR-005 pass, never to a lower version, and remove `staged`. Sources: SRC-002, SRC-004
- **FR-005**: WHEN `install-smoke` names packages THE publish script SHALL install them at the release version in a throwaway consumer (scripts off, no minimum release age, its own HOME) before the move, and as `@latest` after it, failing the run on either failure. Sources: SRC-003
- **FR-006**: `release.yml` SHALL pass `install-smoke: "@stackra/app @stackra/cli"`. Sources: SRC-003

### Non-functional Requirements

- **NFR-001**: a re-run SHALL finish a stopped release without republishing a version (ADR 0453 decision 7). Sources: SRC-002
- **NFR-002**: a re-run SHALL emit one git-tag event (so a tag, a GitHub release, the signed SBOM and `sha256sums.txt`) for every version of the release on the registry whose tag the checkout lacks, published by this run or a stopped one. Sources: SRC-002

## Acceptance criteria

- **AC-001**: WHEN a publish fails part way THE registry's `latest` SHALL be unchanged for every package.
- **AC-002**: WHEN the stopped release is re-run THE remaining packages SHALL publish and `latest` SHALL move to the release.
- **AC-003**: IF a public package depends on a private workspace package THEN THE script SHALL exit 1 before any publish.
- **AC-004**: IF the release-version install smoke fails THEN THE publish script SHALL exit 1 and leave `latest` unchanged for every package.
- **AC-005**: WHEN the release completes THE `@latest` install smoke SHALL run and pass.
- **AC-006**: WHEN a release stopped after publishing (a publish failure, the closure check or the install smoke) is re-run THE run SHALL emit a git-tag event for every public package of the release, and none for a version whose tag origin already has.

## Success Criteria

- **SC-001**: the tests fail on `origin/main`'s workflow (app's `latest` moves to 0.34.0 while csp failed) and pass on this branch — verified by: unit (revert check)
- **SC-002**: the smoke function against the real registry fails for `@stackra/app@latest @stackra/cli@latest` (0.33.1) and passes for 0.33.0 — verified by: e2e (build box)

## Out of scope

- Publishing the missing 0.33.1 versions by hand or moving `latest` back now: only CI publishes, and the owner approves it. The next release (version PR #1105) runs the new path and leaves `latest` on a complete, smoked release.
- Deprecating 0.33.1: a registry decision.
- The pre-publish package checks of STA-2705 (#1120: publint, attw, the packed-tarball smoke): complementary, separate PR.

## Assumptions

- The registry worker in production serves the dist-tag write as on `origin/main` (`write-dist-tag.ts`).

## Status history

- 2026-11-30 · — → Draft · spec author · written from the branch's diff and the audit item
- 2026-11-30 · Draft → Clarified · spec author · scope fixed by the item text and STA-2938's Done when
- 2026-11-30 → Planned (plan.md) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md)
- 2026-11-30 → Implementing (built on the branch, tasks ticked)
- 2026-11-30 · Implementing · spec author · plan completed to the ADR 0502 shape (P-005, contracts, error handling, testing, rollout); AC-004 in EARS form; the Planned approval is the leader's
