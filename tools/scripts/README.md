<!-- Purpose: one line per repo script and how it runs. Boundary: tools/scripts only. Runtime: docs. Governing contract: each script's docblock; ADR 0022. -->

# `tools/scripts/`

One line per script. Each file's docblock is the full contract; the tests are in `__tests__/` (fixtures in
`__tests__/__fixtures__/`) and run with `node --test` in `pnpm validate`. Commands marked † run through
`secrets-exec.mjs`, which decrypts only the names they need from the `agents` scope of figentra/secrets (ADR 0525).

The internal-operations scripts (agent sync, AI spend, the GitHub bots, `pr:merge`, Linear, delegate, guard port,
secrets import, brand pull) move to the private `figentra` CLI (`@figentra/cli`, ADR 0500) once it is published;
until then they run from here and the root `package.json` aliases call them (STA-1857).

| Script                 | Command                                            | Does                                                                                                                                                                          |
| ---------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git-hook-commit-msg.mjs` | lefthook `commit-msg` (before commitlint) | repairs the message: `Refs: STA-<n>` from the branch name, a wrongly cased `Refs:` line, a capitalised subject start; names a header over 100 characters, an upper-case acronym start and a `word:` body line (STA-3766) |
| `git-hook-pre-push.mjs` | lefthook `pre-push` | stops a push from a branch that is not `figentra/sta-<n>-<slug>` (with the rename commands), with a changed member whose `stackra gen --check` fails (regenerated for you to commit), or with a `lang/<locale>/*.json` copy missing keys of its `en` copy (STA-3766) |
| `linear.mjs`           | `pnpm linear <command>` †                          | the Linear client: `start`, `review`, `done`, `comment`, `link`, `create`, `mine`, `open`, `digest`, `check-pr`                                                               |
| `record-terminal-demo.mjs` | `node tools/scripts/record-terminal-demo.mjs --out <file.json> -- <command…>` | records a real CLI session as `TerminalLine[]` JSON for `TerminalDemo` (STA-2041); run it on the testbed |
| `bot-token.mjs`        | `pnpm bot:token [-R owner/repo]` †                 | mints a GitHub App token for `stackra-bot` from the installation on the target repository (stored id only as the fallback, STA-2861); the network layer (30 s connect timeout, retries) of bot-gh, pr-merge, linear |
| `target-repo.mjs`      | —                                                  | names the repository (`owner/name`) a bot gh or git command acts on, so the token is minted for the installation that covers it (STA-2861) |
| `create-smoke.mjs` | `node tools/scripts/create-smoke.mjs --core <dir> --template <dir> --out <dir>` | the create smoke test (STA-2829): `stackra create` on packed tarballs of a built core and a template checkout, `stackra dev`, the health probes, a dev sign-in, the refusal of a missing and a forged token, and a list, create, idempotent replay and read-back of a note; one row per step in `create-smoke.md`. `create-smoke.yml` runs it; run it on the testbed or box, never a workstation |
| `mcp.sh`               | `.mcp.yaml`                                        | launches an MCP server through `secrets-exec.mjs` with only the secrets it names (`--env`), into its environment, never its argv (STA-1617)                                  |
| `mcp-github.headers`   | `mcp.sh` (`.mcp.yaml` server `github`)             | the header mcp-remote sends to the GitHub MCP server: a `${GITHUB_PERSONAL_ACCESS_TOKEN}` placeholder it fills from its environment, never a value                        |
| `secrets-history-scan.mjs` | `pnpm secrets:scan:history scan\|branches\|archive …` | the full-history secret scan of every ref of a mirror clone (branches, tags, `refs/pull/*`), value-free; the merged and snapshot branch list; one verified bundle per branch and the owner's delete commands, never run here (STA-2878, [report](../../docs/security/history-secret-scan-2026-11-26.md)) |
| `secrets-exec.mjs`     | the † scripts, `mcp.sh`                            | runs one command with the named `agents` secrets of figentra/secrets in its environment, decrypted by sops in memory; prints none                                          |
| `ai-spend.mjs`         | `pnpm ai:spend`                                    | today's and the 7-day OpenCode spend against the daily cap                                                                                                                    |
| `bot-gh.mjs`           | `pnpm bot:gh`, `pnpm bot:git` †                    | runs `gh` or `git` as `stackra-bot` (`bot:review` and the `stackra-reviewer` App are retired, ADR 0523 decision 6) |
| `delegate.mjs`         | `pnpm delegate <task-type> "<brief>"`              | hands a task to the executor `.agents/routing.yaml` names, in a fresh worktree (`--issue STA-n` required)                                                                     |
| `draw-landing-art.mjs` | `node tools/scripts/draw-landing-art.mjs`          | draws the landing's engine, stack and monitor line art into `assets/landing/art/` as four mask layers each (`<name>.<tone>.svg`: ground, dots, line, core) for `Illustration` (STA-2041); rerun after any change, the test fails on a stale file |
| `guard-port.mjs`       | `node tools/scripts/guard-port.mjs <dir> <repo>`   | vendors `.agents/hooks` into figentra/os, muslin or juristra (`<dir>` its `.agents/hooks`) with the port hunks (STA-449); the Stackra checkout is `GUARD_PORT_STACKRA` or `~/Projects/stackra`, and muslin needs `GUARD_PORT_MUSLIN_REFERENCE` (STA-2876) |
| `guard-public-content.mjs` | `pnpm public-content` (in `pnpm validate`), the pre-commit hook (`--files`), `release.yml` (`--pack`) | refuses an internal product, person, host, cloud account id or home folder in a tracked file's path or text, or in a tarball. The denied terms are a private policy outside this repository (`--private-policy <file>` or `PUBLIC_CONTENT_PRIVATE_POLICY_FILE`; `--hash <term>` prints an entry), because a hash of a short name can be recovered; without it the guard says so and checks home folders only. `public-content.policy.yaml` only `allow`s a path, one line by its hash (`--hash-line <path>:<n>`) or a package, each with its reason and issue; an invalid policy, or a named private policy that cannot be read, fails the run (STA-2876, STA-2911) |
| `linear-reconcile.mjs` | `linear-sync.yml` (CI)                             | nightly repair of Linear state from GitHub PRs and ADR statuses; the private repos it also reads come from `--extra-repos` (the `LINEAR_RECONCILE_EXTRA_REPOS` variable), not the public list |
| `changeset-check.mjs`  | `pnpm changeset:check` (in `pnpm verify`, the Quality Gate) | fails when a changed published member has no changeset naming it; an empty changeset with a reason waives (STA-2604, ADR 0013) |
| `merge-queue-guard.mjs` | `ci.yml` "Merge-queue guard (version PR alone)" (CI, merge-queue groups) | fails a merge-queue group that holds the changesets version commit (`chore(release): version packages`) together with any other commit, so the version PR merges alone and no PR ships outside its release notes; the step summary says which PR to re-queue and when (STA-3764) |
| `security-scan.mjs`    | `pnpm security:sast`, `pnpm security:dast`         | the Stackra Semgrep rules gated by their baseline, and an OWASP ZAP scan gated by its policy; pinned Docker images; active scans only against a local host ([Security testing](../../apps/docs/src/docs/runbooks/security-testing.mdx), STA-2821) |
| `pr-merge.mjs`         | `pnpm pr:merge [-R owner/repo] <n>` †              | the only agent merge (enqueues where a merge queue exists); the gate and the ruleset are the merge condition since ADR 0523: open, not draft, green Quality Gate on the head, a merge state the ruleset lets merge (a red non-required check is reported, not blocking), no `hold` label; owner approval for design and risk:R3 |
| `gate-run.mjs`         | `pnpm verify:ci` (box or by hand)                  | runs the Quality Gate's own steps from `.github/workflows/ci.yml` (`dependency-scan` and `gate` jobs) in order on this checkout, as a manual run, inside `mise exec` with each job's toolchain; skips action steps and pull-request-only steps; `--list` prints the plan, `--only <step>` runs one; its test plans ci.yml against package.json in `pnpm validate` (STA-3938, ADR 0166 amendment 2026-12-09) |
| `squawk-baseline.mjs`  | `ci.yml` "Migration lint (Squawk)" (CI)            | judges Squawk's JSON reports against `squawk-baseline.jsonc` (STA-2788): a finding passes only in a file pinned by exact path and SHA-256 under that rule; a changed or missing pinned file, a stale entry or rule, one main's list (at the merge base) lacks, a deleted or renamed list, no merge base, and any other finding fail |

The repository checks, `pnpm new`, `pnpm doctor`, `pnpm eas:preflight`, the structure page and the architecture map
are `stackra` commands of `@stackra/cli` (`stackra --help`); their data files stay here (`any-ratchet.baseline.yaml`,
`duplication-baseline.yaml`).

## Rules

- A script that changes behaviour changes its test in `__tests__/` in the same commit.
- Exit codes are documented in the docblock; a Linear failure never fails a gate
  ([ADR 0065](../../apps/docs/src/docs/adr/0065-linear-gate-is-checked-offline.mdx) rule 7).
- No token in argv, a file or the output.
