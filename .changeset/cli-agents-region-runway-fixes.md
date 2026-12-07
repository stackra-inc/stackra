---
"@stackra/agents": patch
"@stackra/cli": patch
"@stackra/console": patch
"@stackra/runway": patch
"@stackra/skills": patch
---

A fresh app from `stackra create` now passes its own agent, region and runway commands (STA-3462, the CLI 0.34.0
test report's R5, R6, R8, R9, R14 and R15).

- `stackra agents sync` and `stackra agents check` accept a `CLAUDE.md` that only imports `AGENTS.md`, as the
  starter's documented one does, instead of calling it a conflict. `stackra create` runs the agent sync once when the
  starter carries an `.agents/` source, so the links a starter tarball cannot hold (`.claude/hooks/guard.mjs`) exist
  and the app passes `stackra agents check` as created.
- `stackra create` asks where staging and production run only when the root runway has something to place. With the
  minimal profile (staging and production still commented out) it asks nothing, warns that an explicit `--region`
  placed nothing, and leaves the region out of the `--json` result.
- `runway status`, `runway env orphans`, `runway env check --values` and a deploy's workflow dispatches refuse a root
  runway with no `providers.github` in one line ("runway.yaml names no providers.github repository") instead of a
  TypeError.
- `stackra add` reads the registry's version rows (`{ version, publishedAt, deprecated }`) as version strings, and an
  answer it cannot read is one line naming the field, not the raw schema issue list.
- `--version` answers on every command, also when the command's own required argument is missing
  (`stackra create --version`).
- A starter `.tgz` made with macOS tar is read: its AppleDouble `._*` entries are skipped, and a file with no top
  folder is refused with the one-folder shape a `.tgz` must have.
