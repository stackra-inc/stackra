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
- **P-005**: the Stackra release (`release.yml`) passes `install-smoke: "@stackra/app @stackra/cli"` — Validates: FR-006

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

- C1 the publish script (`.github/workflows/runway-npm.yml`, the Registry step): the closure preflight, the `staged`
  publish, the registry read-back, the release-version install smoke, the `latest` move (never backwards) with the
  `staged` removal, and the `@latest` install smoke. New `workflow_call` input `install-smoke`.
- C2 the Stackra release (`.github/workflows/release.yml`): passes `install-smoke: "@stackra/app @stackra/cli"`, what
  `stackra new` and a new app install.
- C3 the tests (`tools/scripts/__tests__/runway-npm-workflow.test.mjs`): extract the script from the workflow and run
  it with real bash, curl and jq against a fake registry over loopback HTTP, `pnpm` and `git` stubbed.
- C4 the docs (`apps/docs/src/docs/runbooks/release.mdx`, `.github/workflows/README.md`): `staged`, the closure, the
  smoke and how a stopped release finishes.

```ts
// C1: runway-npm.yml workflow_call input, YAML shown as its TypeScript shape.
type RunwayNpmInputs = {
  /** Space-separated public workspace package names installed after the publish; "" runs no smoke. */
  "install-smoke"?: string;
};

// C3: the fake registry each test starts; `latest` and `staged` are read back after the run.
type FakePackument = {
  "dist-tags": Record<string, string>;
  versions: Record<string, { dependencies?: Record<string, string> }>;
};
```

## Files and folders

```text
.github/workflows/
├── runway-npm.yml                                   (changed)
├── release.yml                                      (changed)
└── README.md                                        (changed)
tools/scripts/__tests__/runway-npm-workflow.test.mjs (new)
apps/docs/src/docs/runbooks/release.mdx              (changed)
.agents/specs/sta-2938-release-closure/              (new)
```

- `.github/workflows/runway-npm.yml`
- `.github/workflows/release.yml`
- `tools/scripts/__tests__/runway-npm-workflow.test.mjs`

## Data models and migrations

none

## Contracts

- `runway-npm.yml` `workflow_call` input `install-smoke` (new, optional, default `""`: no smoke; the closure check runs
  regardless).
- Registry dist-tags: every version is published under `staged`; `latest` is written with
  `PUT {registry}-/package/<name>/dist-tags/latest` and the same per-package OIDC publish token, and `staged` is
  removed with `DELETE` (the npm dist-tag protocol the registry serves in `write-dist-tag.ts`).

## Error handling

- Preflight refusal: one `::error title=Release closure::` per offending dependency, exit 1, nothing published.
- A publish failure: the run stops; `latest` is unchanged; a re-run skips what is on the registry and continues.
- Any stop after a publish pushes no tags (changesets/action fails the step). The re-run does not republish a
  version on the registry, but tags it and emits its git-tag event when the checkout (all of origin's tags,
  fetch-depth 0) lacks the tag, so the stopped run's versions get their tags, GitHub releases, SBOM and
  `sha256sums.txt`; a version whose tag origin has is skipped with no event (NFR-002, AC-006).
- Closure read-back or release-version smoke failure: `::error`, exit 1, `latest` unchanged.
- `@latest` smoke failure after the move: the run is red (an incident for release-operations, per the runbook).
- Removing `staged` failing: a warning only; `latest` is already right.

## Security and tenancy

No secret value: each package still gets its own short-lived token from the OIDC exchange, masked and unset after
use. The smoke consumer runs outside the repository with scripts off and a HOME of its own, so the runner's `~/.npmrc`
and its token reference are never read. No tenancy.

## Testing strategy

- AC-001, AC-002, NFR-001: "a publish that stops part way (0.33.1) leaves latest on the last complete release", with
  its re-run in the same test.
- AC-003: "a public package depending on a private workspace package is refused before any publish"; the exact pin of
  FR-001: "an exact internal pin the release does not publish and the registry lacks is refused".
- AC-004: "a release whose smoke install fails does not move latest".
- AC-005, FR-005: "the install smoke runs at the release version before latest moves, then as @latest".
- FR-004 (P-003): "latest never moves backwards"; FR-002 (P-001): "a complete release publishes under staged".
- FR-006 (P-005): "release.yml: the Stackra release smokes what a new app installs".
- NFR-002, AC-006: the part-way test asserts the re-run's git-tag events for every package; "the re-run after a
  failed smoke tags every version the stopped run published", "the re-run after a failed closure check tags what
  was published", "a version already on the registry and tagged is skipped with no git-tag event". Revert check:
  with the step 2 of the first commit (skip before tagging), those four fail.
- Revert check (SC-001): with the `runway-npm.yml` and `release.yml` of `origin/main`, all nine tests fail.
- SC-002 (e2e, build box): the extracted `smoke` function against the real registry fails for
  `@stackra/app@latest @stackra/cli@latest` (`ERR_PNPM_NO_MATCHING_VERSION`) and passes for 0.33.0.

## Rollout

No package changes, so no changeset. The next release (the version PR) runs the new path: it publishes the whole
fixed group under `staged`, checks the closure, smokes and only then moves `latest`, which repairs the broken `latest`
of today. Publishing stays behind the owner's `release` environment approval (ADR 0468).

## Delegation and risk plan

One session, one branch in core. Change risk R2 (the release path): leader approval of the plan. Follow-up: STA-2705
(#1120, pre-publish package checks) is complementary.

## ADRs

ADR 0453 (decisions 6, 7 and 9), ADR 0177 (PK4, PK5), ADR 0468, ADR 0502: all Accepted.

## Docs

`apps/docs/src/docs/runbooks/release.mdx`, `.github/workflows/README.md`.

## Deploy modes

| Mode       | Behaviour    |
| ---------- | ------------ |
| SaaS       | as described |
| On-prem    | same         |
| Air-gapped | same         |

## Complexity tracking

none
