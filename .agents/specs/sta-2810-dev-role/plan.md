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

- **P-001**: under `dev` with a set naming a user, `devSignInUser` answers it; otherwise none — Validates: AC-002, AC-008
- **P-002**: in `test`, `preview`, `staging`, `production` and on a deployed platform, `devSignInUser` throws
  `ConfigInvalidError` — Validates: AC-003
- **P-003**: after `seedDevOwner`, the production decision point allows any permission for the dev user at the root
  and below, and nothing for another user — Validates: AC-005
- **P-004**: a held snapshot or no store means no write — Validates: AC-006
- **P-005**: the generated seed follows `PostgresDatabaseDriver.connect` and passes only `devSignInUser`'s answer —
  Validates: AC-007, AC-009

## Architecture overview

Before: `stackra dev` handed a service the dev issuer's public key set, a dev token verified, and once AccessControl is
bound to IAM (stackra#1225) the token's user held no policy snapshot, so every action answered 403. After: the CLI's
`devIssuerEnv` adds the workspace's seeded dev user to the set as `stackra_dev_user`. In the service, `devIssuerSet`
(internal to `@stackra/app/server`) parses the set under the dev issuer's existing gate: none without dev keys, a
`ConfigInvalidError` when keys are set in any environment the one reader (`runningEnvironment()`) does not answer
`dev` for, else the keys and the user. `devIssuerKeys` now reads through it. `devSignInUser(container)` answers that
user from the bound `BearerConfig`. The generated boot of a service that runs `@stackra/iam`, `@stackra/app` and a
database calls `devSignInUser` after `PostgresDatabaseDriver.connect` and, when it answers a user, `seedDevOwner`
writes that user a version-1 owner-at-root snapshot into the bound `PolicySnapshotStore`. The decision point is the
production one; nothing bypasses authorisation.

## Components and responsibilities

- `DEV_ISSUER.userMember` (`@stackra/app`): the set member's name, `stackra_dev_user`.
- `devIssuerSet` and `DevIssuerSet` (`@stackra/app/server`, internal): parse and gate the set; cache per config.
- `devIssuerKeys` (`@stackra/app/server`): the keys of the set, unchanged contract.
- `devSignInUser` (`@stackra/app/server`): the seeded dev user under `stackra dev`, or undefined.
- `seedDevOwner` (`@stackra/iam`): the owner-at-root snapshot, never replacing a held one.
- `devIssuerEnv` (`@stackra/cli`): names the user in the set.
- `emitBoot` (`@stackra/gen`): the two generated boot lines.

## Files and folders

```text
packages/runtime/app/
  src/core/constants/dev-issuer.constant.ts
  src/server/functions/{dev-issuer-keys,dev-issuer-set,dev-sign-in-user}.function.ts
  src/server/functions/__tests__/{dev-issuer-set,dev-sign-in-user}.function.test.ts
  src/server/types/dev-issuer-set.type.ts
  src/server/index.ts
packages/security/iam/
  src/core/functions/seed-dev-owner.function.ts
  src/core/functions/__tests__/seed-dev-owner.function.test.ts
  src/core/index.ts
packages/developer/cli/
  src/node/dev-issuer/functions/dev-issuer-env.function.ts
  src/node/dev-issuer/functions/__tests__/dev-issuer-env.function.test.ts
packages/developer/gen/
  src/core/functions/emit-boot.function.ts
  src/core/functions/__tests__/emit-boot.function.test.ts
apps/docs/src/docs/
  adr/0206-zitadel-is-the-identity-provider-and-stackra-identity-is-provider-neutral.mdx
  development.mdx
.changeset/
  dev-sign-in-dev-role.md
```

## Data models and migrations

No new table or migration. The seed writes one row into the service's existing `iam.policy_snapshots` (the IAM
migration stackra#1225 brings), on a developer machine only.

## Contracts

- `DEV_ISSUER.userMember: "stackra_dev_user"`; the dev key set is `{ keys: JsonWebKey[], stackra_dev_user?: usr_ }`.
- `devSignInUser(container: Container): PublicId<"usr"> | undefined`, exported from `@stackra/app/server`.
- `seedDevOwner(container: Container, user: PublicId<"usr">): Promise<void>`, exported from `@stackra/iam`.
- `devIssuerKeys(config, environment)` keeps its signature and answers.

## Error handling

- Dev keys outside `dev`, or a `stackra_dev_user` that is not a `usr_` id: `ConfigInvalidError` on `BearerConfig`
  naming `STACKRA_DEV_ISSUER_KEYS`, never a value; `createApp` already refuses to boot with them.
- No `PolicySnapshotStore` bound, or a snapshot already held: `seedDevOwner` writes nothing and does not throw.

## Security and tenancy

The role exists only where the dev issuer does: a process the one environment reader answers `dev` for, carrying the
runtime-only dev key set that `stackra dev` alone writes. Every deployed environment either has no dev keys (no user,
no seed) or refuses to boot. The snapshot has no tenant, so a dev token minted with `--scope` or `--user` gets no role
and 403 paths stay testable. The user id is public; no secret is involved.

## Testing strategy

- AC-001: `dev-issuer-env.function.test.ts`.
- AC-002, AC-003, AC-008: `dev-sign-in-user.function.test.ts` ("refuses in every deployed environment, named by the
  variable or reported by the platform"); `dev-issuer-set.function.test.ts`.
- AC-004: `dev-issuer-set.function.test.ts` ("refuses a user that is not a usr_ public id, even in dev").
- AC-005, AC-006: `seed-dev-owner.function.test.ts` (through the production decision point).
- AC-007, AC-009: `emit-boot.function.test.ts`.
- Revert check: making `devIssuerSet` skip the environment check fails the two refusal tests.

## Rollout

Changesets: `@stackra/app`, `@stackra/iam`, `@stackra/gen` and `@stackra/cli` minor. Developers get the role on their
next `stackra gen` and `stackra dev`; deployments need nothing. Off by default: without dev keys nothing is seeded.
