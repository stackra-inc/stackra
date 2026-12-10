---
"@stackra/runway": minor
"@stackra/identity": patch
---

`runway identity apply` installs the ZITADEL claims target and writes its signing key into the vault (STA-4010, ADR 0206 amendment of 2026-12-09). A new, optional `providers.zitadel.bootstrap.claims` block (an `endpoint` per instance; `target`, default `stackra-claims`; `timeoutSeconds`, default 10; `secret`, default `ZITADEL_CLAIMS_SIGNING_KEY`) makes the run find or create the target as a call (`restCall`, `interruptOnError: true`), point it at the endpoint and set its `preuserinfo` and `preaccesstoken` function executions. ZITADEL answers the key only when it makes the target, so the key goes from that answer straight into the vault, never into a log; `--rotate` gives an existing target a new one. `runway identity plan` lists the target.

The `IdentityProviderAdmin` port changes: `createTarget` and `updateTarget` take an `IdentityTargetSpec` with a `kind` (`IdentityTargetKind`: `webhook` or `call`), and drivers implement `setFunctionExecutions`. The plan gains `claims` and the outcome `claimsTargetId`.

`@stackra/identity`'s `installClaimsAction` now reads the target's shape from one constant, `ZITADEL_CLAIMS_ACTION`, which Runway's settings are pinned equal to, so both install the same target. No behaviour changes there.
