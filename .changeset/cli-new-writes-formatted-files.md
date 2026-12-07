---
"@stackra/cli": patch
---

`stackra new service` and `stackra new package` now write files that already pass the app's own
`oxfmt --check .` (STA-2869). Before, a new member failed the starter's formatter check on four files until someone
ran `pnpm format`: devDependencies were out of order (the `--data` test peers came after `vitest`), turbo.jsonc was a
single line over 100 columns, and README.md and AGENTS.md were not wrapped the way the starter's
`proseWrap: "always"` wraps them. Now dependency maps and keywords are written in oxfmt's package.json order,
turbo.jsonc has one key per line, Markdown paragraphs are wrapped at 100 columns whatever the description's length,
and the package AGENTS.md table is aligned. A unit test formats every written file with oxfmt and the starter's
options, and fails if any file would change. A member written before this release still differs from the template
under `stackra new --over`; run `pnpm format` once to clear it.
