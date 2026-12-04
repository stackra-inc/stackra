---
"@stackra/cli": minor
---

`stackra` is the one front door of a created app (A45). New task commands answer every root script that ran a tool:
`stackra install` (`i`), `format`, `format:check`, `spell`, `lint:root`, `test:int`, `test:coverage`, `test:e2e`,
`secrets-scan` and `clean`; `build`, `typecheck`, `lint` and `test` at the workspace root now run the same table. Each
prints the exact command line before running it, passes the words after `--` to the tool and exits with the tool's
code. A task's tool comes from the workspace root's own `node_modules/.bin` only (pnpm and gitleaks from the system
`PATH`); a missing tool is one line and exit 127. An app replaces a wrapper task's tool under `package.json`
`stackra.tasks.<name>` (a list of words); the program must be a tool in the root's `node_modules/.bin`, and a path,
`stackra` itself (by name in any case or by real path), a shell, `env` and script runners are refused. `stackra x
<tool> -- args` runs a tool from the app's own `node_modules/.bin`, exactly as typed, and refuses a tool the app has
not installed, a path or flag-like name, and the CLI itself judged by the file. `stackra check --list` (and `verify
--list`, `--format json` or `--json`) prints the gate's steps from the one `CHECK_PHASES` definition, each row with the
flags that scope it (`--fix`, `--affected`, `--base`), so CI can read it instead of copying it. The `stackra` binary is
also the launcher: installed once globally, inside an app it hands the command line to the app's pinned
`@stackra/cli` and says so when the versions differ (`STACKRA_DELEGATED=1` keeps the launcher's own copy). It looks
only up to the app's root, refuses a copy whose bin leaves its package, and in an app that pins the CLI without
installing it runs only `install`, help and `--version`. `stackra`, `stackra --help` and `stackra help` group the
commands as Tasks, Tools and Project and never name the engine; `encore:prepare` is now hidden and its help names no
engine.

Compatibility: no command or script is renamed. At the workspace root `stackra build|typecheck|lint|test` now print
their command line first (one extra line on standard output, which a caller that parses it will see), accept tool
arguments after `--`, and need turbo in the root's `node_modules/.bin`; they never read `stackra.tasks`, and root
`stackra start` keeps its plain fan-out. In a member they run as before. `encore:prepare` still runs by its name but no
longer appears in lists, completion or suggestions. `stackra --help --json` is unchanged (the console's full list); the
text page is the new grouped one. Windows runs through WSL2 (tools start without a shell, so native `.cmd` shims do
not start).
