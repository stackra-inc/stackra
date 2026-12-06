---
"@stackra/cli": minor
---

New `stackra upgrade` (ADR 0199 decision 2, STA-145): moves a consumer workspace from the `@stackra/*` version it pins
to a release (by default the CLI's own version) in one step. It prints the note of every release in between that has an
upgrade entry (oldest first, each with the manual step it asks for), moves every exact `@stackra/*` pin in
`pnpm-workspace.yaml` and each member's `package.json` (prefix and layout kept; `workspace:`, `catalog:`, ranges and
`@stackra-pro/*` left alone), then runs `pnpm install`, each entry's commands (`stackra encore:prepare` in every service
from 0.30.0) and `stackra gen`. `--dry-run` prints the plan, the notes and every diff and writes nothing; `--no-install`
writes and prints the commands; `--only`, `--list`, `--from`, `--to`, `--allow-dirty` and `--json`. It refuses a dirty
working tree, an inexact version and a pin newer than the target (exit 2); after a failed command it names the re-run
(`--from <old> --to <new> --allow-dirty`), which installs again and runs every step. It edits no source file yet: the
ast-grep and ts-morph codemods are a follow-up, so a moved import or a changed driver port is a note.

New `stackra upgrade-notes`, run by `pnpm validate`: it fails when a pending `@stackra/*` changeset or a released
`@stackra/*` changelog entry from 0.4.0 on carries a break mark and has no upgrade entry. A changeset names its entry on
a line `Upgrade entry: <id>`. The entries cover every such release from 0.4.0 to 0.34.0.
