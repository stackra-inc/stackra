---
"@stackra/cli": minor
---

New `stackra upgrade` (ADR 0199 decision 2, STA-145): moves an app to a newer Stackra release in one step. The target
is `--to <version>`, else the latest release on the app's own registry (the `latest` of `@stackra/cli` where
`--registry`, `STACKRA_REGISTRY` or the workspace `.npmrc` points). It moves every exact `@stackra/*` and
`@stackra-pro/*` pin in `pnpm-workspace.yaml` and each member's `package.json` (prefix and layout kept; `workspace:`,
`catalog:` and ranges left alone), runs `pnpm install`, the steps of any codemod in between and `stackra gen`, then
prints the upgrade note of every release line it crossed, read from the notes the new CLI ships (`dist/upgrade-notes`,
the pages of the docs' Upgrading section). `--dry-run` prints the pins with their diffs, the commands and the notes and
writes nothing; `--no-install` writes the pins and prints the commands; `--from`, `--only`, `--list`, `--allow-dirty`,
`--registry` and `--json`. It refuses a dirty working tree, an inexact version and a pin newer than the target (exit 2);
after a failed command it names the re-run (`--from <old> --to <new> --allow-dirty`). It edits no source file: each
note names the manual edits.

New `stackra upgrade-notes [--from] [--to]`: prints the upgrade notes between two versions, from the app's oldest pin to
the latest release by default, or as `--json`.

A `stackra` launcher installed outside the app now runs `upgrade` and `upgrade-notes` itself instead of handing them to
the app's own, older CLI, which does not know them ("The command "upgrade" does not exist").
