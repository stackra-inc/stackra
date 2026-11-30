# Implementation Plan: a dev-only role for the seeded dev user

**Spec**: `.agents/specs/sta-2810-dev-role/spec.md` · **Linear**: STA-2810 · **Date**: 2026-11-30

**Input**: Feature specification from `.agents/specs/sta-2810-dev-role/spec.md`

## Summary

The dev key set `stackra dev` hands a service gains one public member, `stackra_dev_user`, naming the workspace's
seeded dev user. `@stackra/app` parses it under the dev issuer's existing gate (`devIssuerSet`, internal; `devIssuerKeys` now reads through it) and answers it from a
container (`devSignInUser`, reading the environment through `runningEnvironment()` only when dev keys are set).
`@stackra/iam` gains `seedDevOwner(container, user)`, which writes an owner-at-root snapshot into the bound
`PolicySnapshotStore`. Gen's `emitBoot` calls the two after the database connects in a service that runs
`@stackra/iam` and `@stackra/app`. No new configuration field or safety-critical variable: the user rides in the
already runtime-only key set.

## Technical Context

- **Language**: TypeScript (ESM)
- **Members**: `packages/runtime/app`, `packages/security/iam`, `packages/developer/gen`, `packages/developer/cli`
- **Testing**: vitest in `src/**/__tests__/`
- **Storage**: one row in the service's `iam.policy_snapshots` on a developer machine
- **Runtime target**: services run by `stackra dev`

## Constitution Check

| Law                                   | Result | Note                                                                     |
| ------------------------------------- | ------ | ------------------------------------------------------------------------ |
| Boundaries (tier direction, ADR 0003) | PASS   | app and iam stay independent; the generated boot imports both            |
| Secrets (ADR 0009)                    | PASS   | none; the user id is public                                              |
| Security                              | PASS   | the dev role exists only where the dev issuer does; deployed never seeds |
| HTTP and events                       | PASS   | no route or event                                                        |
| Tenancy                               | PASS   | the snapshot has no tenant; tenant-scoped tokens are not seeded          |
| Delegation                            | PASS   | Claude only                                                              |
| Test placement (ADR 0022)             | PASS   | tests in `__tests__/`                                                    |
| Versions and catalogs                 | PASS   | changesets: app, iam, gen and cli minor                                  |
| Deploy modes (ADR 0076)               | PASS   | developer machine only                                                   |
| Licence tier (ADR 0077)               | PASS   | free, MIT                                                                |
| Docs and ADRs                         | PASS   | ADR 0206 amendment decision 5, the development guide, the starter README |

## Deploy modes

| Mode       | Behaviour                                                                 |
| ---------- | ------------------------------------------------------------------------- |
| SaaS       | no dev keys, so `devSignInUser` answers no one and the boot seeds nothing |
| On-prem    | same as SaaS                                                              |
| Air-gapped | same as SaaS                                                              |

## Correctness properties

- **P-001**: under `dev` with a set naming a user, `devSignInUser` answers it; otherwise none — Validates: AC-002
- **P-002**: in `test`, `preview`, `staging`, `production` and on a deployed platform, `devSignInUser` throws
  `ConfigInvalidError` — Validates: AC-003
- **P-003**: after `seedDevOwner`, the production decision point allows any permission for the dev user at the root
  and below, and nothing for another user — Validates: AC-005
- **P-004**: a held snapshot or no store means no write — Validates: AC-006
- **P-005**: the generated seed follows `PostgresDatabaseDriver.connect` and passes only `devSignInUser`'s answer —
  Validates: AC-007
