---
"@stackra/cli": minor
---

`stackra check` fails closed in CI: a phase whose tool is not installed now fails the run with a `not-run` finding that
names the tool and how to install it, instead of a silent skip. CI is `CI` or the variable of any common CI service
(`GITHUB_ACTIONS`, `GITLAB_CI`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `CIRCLECI` and others), or `STACKRA_CI`.
`--allow-skip <phase,…>` (also on `verify`, `code:check`, `code:fix`) allows the skip; the phase's row then reads
`skipped by --allow-skip`, a line after the table lists those phases, and the phase carries one `allowed-skip` warning
so `--format json` and the GitHub annotations report it too. `check --list` keeps `--allow-skip <phase>` on the row it
names. "Not installed" is a typed mark on the phase outcome, not its wording. On a developer machine a missing tool is
still a skip shown in the table.

Compatibility: a CI job whose image lacks a tool the gate uses (oxfmt, cspell, gitleaks, oxlint, turbo) now fails;
install the tool or add `--allow-skip <phase>`. Runners that set only `TF_BUILD` or `JENKINS_URL` (no `CI`) now count as
CI too.
