---
"@stackra/repo-checks": patch
"@stackra/gen": patch
---

`stackra check` gains the `bot-lockfile-commit` rule (STA-3975, SEC-09 of the 9 December 2026 security audit): a workflow that commits a pull request's output with a write credential (`workflow_run` or `pull_request_target`) may name a lockfile only on a comment line or an `::error` refusal, so a bot can never commit lockfile changes a pull request produced. The error-code catalogue of `@stackra/gen` lists the new code. In this repository Regen no longer puts `pnpm-lock.yaml` in its patch, and Regen (push) refuses a patch with a lockfile and fails when the lockfile is stale, so the author commits it.
