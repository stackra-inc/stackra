---
"@stackra/runway": minor
"@stackra/cli": patch
---

Runway accepts the build box as a second proved runner, besides a GitHub Actions job (ADR 0523 amendment of 2026-12-09, STA-3856). A root runway lists it under `providers.runners` (vault origin, the machine identity's id, the credential file's path, the environments it is accepted for). The new `proveRunner` gates secret reads (`readMemberSecrets`, so `runway secrets sync` and the Workers deploy), `runway env check --values`, `runway env orphans`, `runway principals --apply` and the approval of `stackra deploy` and `stackra promote`: with `STACKRA_RUNNER` set it checks that the runner is listed for every environment the run touches, that its credential file is a private regular file, that the vault accepts the credential at its Universal Auth login and that the identity it vouches for is the pinned one; without it the GitHub OIDC proof runs as before. New exports: `RUNWAY_RUNNERS_SCHEMA`, `runnersOf`, the `RunnerIdentities` port with its `infisical-universal-auth` and `memory` drivers, `proveRunner`, `RunnerProof` and `RUNWAY_RUNNER_PROOF`. See the runbook "Build box as a Runway runner".
