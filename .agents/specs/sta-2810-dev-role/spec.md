# Feature Specification: a dev-only role for the seeded dev user

**Feature Branch**: `figentra/sta-2810-dev-role`

**Created**: 2026-11-30

**Status**: Implementing

**Tier**: feature

**Approver**: the CTO (technical stop; approval pending)

**Linear**: STA-2810

**Clarifications status**: complete

**Input**: With the dev sign-in (STA-2795, stackra#1104) a created app can call a protected route locally, but once
gen binds `AccessControl` to IAM (STA-2810, stackra#1225) the dev user has no policy snapshot, holds nothing, and every
call of the starter's notes actions answers 403. The readiness audit (batch WE, item WE.3): under `stackra dev` only,
the seeded dev user holds a role that can call the example notes actions (an owner-at-root policy snapshot seeded
locally), gated on the platform-aware environment reader, never a default that treats an unknown environment as dev,
with a test that a deployed environment refuses it. HIGH (auth): dev-only, off by default.

### Sources

- `packages/runtime/app/src/server/functions/dev-issuer-keys.function.ts` (the dev set and its gate, STA-2795)
- `packages/runtime/app/src/server/functions/running-environment.function.ts` (the one reader, STA-2844)
- `packages/developer/cli/src/node/dev-issuer/functions/dev-issuer-env.function.ts` (what `stackra dev` hands a
  service)
- `packages/security/iam/src/core/drivers/store-policy-source.driver.ts`, `.../contracts/ports/policy-snapshot-store.port.ts`
  and `.../core/services/policy-decision-point.service.ts` (a principal with no snapshot holds nothing; a grant at a
  node covers the nodes below; a call with no scope acts at the root)
- `packages/developer/gen/src/core/functions/emit-boot.function.ts` (the generated boot) and stackra#1225 (the
  `AccessControl`, `PolicySource` `store` and `PolicySnapshotStore` `postgres` binding)
- ADR 0206 (amendment of 2026-11-26), ADR 0208 (decisions 1 to 4), ADR 0132 (decision 5), ADR 0296 (amendment
  2026-11-26), ADR 0170 (decision 5)

## Impact

- **Apps touched**: apps/docs (ADR 0206 amendment decision 5, the development guide)
- **Services touched**: none (a generated boot changes in services that run `@stackra/iam` and `@stackra/app`)
- **Packages touched**: app (`@stackra/app`: `DEV_ISSUER.userMember`, `devSignInUser`, the internal `devIssuerSet` (the dev set
  parser, which `devIssuerKeys` now reads through); iam (`@stackra/iam`: `seedDevOwner`); gen (`@stackra/gen`: `emitBoot`); cli (`@stackra/cli`:
  `devIssuerEnv` names the seeded dev user in the set)
- **Public contract change**: new export `devSignInUser(container)`
  (`@stackra/app/server`) and `seedDevOwner(container, user)` (`@stackra/iam`); `DEV_ISSUER` gains `userMember`
  (`stackra_dev_user`); the dev key set (`STACKRA_DEV_ISSUER_KEYS`) may carry a `stackra_dev_user` member, refused
  when it is not a `usr_` id. No manifest, port or schema field changes.
- **Cross-service events**: none
- **Tenancy and data**: one policy snapshot row for the dev user in the service's own `iam.policy_snapshots`, with no
  tenant, on a developer machine only
- **Security and privacy**: a role granted on the authorization path, bounded to `dev` by the gate of ADR 0206
  amendment decision 3 (the one reader's answer and the runtime-only dev key set); a deployed process never reaches
  the seed (it never boots with dev keys, and without them `devSignInUser` answers no one without reading
  anything); no personal data (the dev user is generated)
- **Secrets**: none; the dev user id is a public id beside the public key set
- **ADR needed**: ADR 0206 amendment of 2026-11-26, decision 5 (in this branch)
- **New dependencies**: none
- **Deploy modes**: developer machine only; SaaS, on-prem and air-gapped boot exactly as before
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: none
- **Docs to update**: ADR 0206 amendment decision 5, apps/docs development.mdx, the starter README (stackra-template
  PR), changesets
- **Lane**: full
- **Change risk**: R3 (authorization path: a seeded owner role, bounded to dev by the boot-time gate)

## Acceptance criteria

- **AC-001**: WHEN `stackra dev` runs a service THE CLI SHALL name the workspace's seeded dev user in the dev key
  set's `stackra_dev_user` member, beside the public keys only.
- **AC-002**: WHEN dev keys name a user in `dev` THE `devSignInUser` function SHALL answer that user (the running
  environment from the one reader).
- **AC-003**: IF dev keys are set in any running environment but `dev` THEN THE `devSignInUser` function SHALL refuse
  with `ConfigInvalidError`.
- **AC-004**: IF the set's `stackra_dev_user` is not a `usr_` public id THEN THE dev set parser SHALL refuse the set
  with `ConfigInvalidError`, even in `dev`, so `createApp` fails boot.
- **AC-005**: WHEN `seedDevOwner` runs THE function SHALL write the user a version-1 snapshot granting
  `SystemRole.Owner` at the scope root (`ScopeConfig.root`, `platform` without it; the tree's node id when it has the
  node) with the owner role holding the wildcard, so the production decision point allows any permission at the root
  and below for that user and for no one else.
- **AC-006**: IF the user holds a snapshot or no store is bound THEN THE `seedDevOwner` function SHALL write nothing.
- **AC-007**: WHEN gen writes a service boot with iam and app THE `emitBoot` function SHALL seed the owner role after
  the database connects, for the user `devSignInUser` answers (a service that runs `@stackra/iam`, `@stackra/app`
  and a database).
- **AC-008**: IF no `BearerConfig` is bound or it holds no dev keys THEN THE `devSignInUser` function SHALL answer no
  user without reading the environment.
- **AC-009**: IF a service does not run both `@stackra/iam` and `@stackra/app` THEN THE `emitBoot` function SHALL emit
  no seed.

AC-003 covers `test`, `preview`, `staging` and `production` named by the variable, and a deployed platform that
reports its environment with no variable or with `STACKRA_ENVIRONMENT=dev` set by mistake.

## Compatibility and migration

- Additive. A dev key set without `stackra_dev_user` (an older `stackra dev`) seeds nothing and verifies as before.
- Deployed services: the generated boot gains two lines that answer no one outside `stackra dev` and read nothing
  when no dev keys are set; behaviour is unchanged.
- The seed lands in the service's own `iam.policy_snapshots`, so it needs the IAM migration that the STA-2810 binding
  (stackra#1225) already brings; without a bound `PolicySnapshotStore` nothing is written.

## Risks

- A dev role in a deployed environment. Mitigated by reusing the dev issuer's gate (the reader's `dev` answer, the
  runtime-only key set, the boot refusal) and by the test that every deployed environment refuses `devSignInUser`.
- The seeded snapshot outliving a later real snapshot: it never does, since `write` keeps only a higher version and
  the seed is version 1 and never overwrites.
- Owner is broad: it is the developer's own machine and own generated user; other users and tenant-scoped tokens stay
  without a role so 403 paths remain testable.

## Open questions

None.

## Status history

- 2026-11-30 → Clarified (batch WE item WE.3; STA-2810's "every call is 403" follow-up of STA-2795)
- 2026-11-30 → Planned (plan.md) — Approved by Abdelrhman Kouta (owner) 2026-11-30
- 2026-11-30 → Tasked (tasks.md; built in the same branch)
- 2026-11-30 → Implementing (built on figentra/sta-2795-dev-sign-in; awaiting the CTO's approval)
