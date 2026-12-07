---
"@stackra/cli": patch
---

`stackra create` no longer reports green while the new app fails its own checks (STA-3476). After the type-check and
the tests, it now runs the app's own `validate` script when the app has one: the config, structure and docs checks
that `pnpm verify` runs without code. A finding is a warning, not a stop. The app still builds and runs, so the folder
is still committed, but the run shows what the checks found and the next steps name `pnpm run validate`. `--no-check`
skips this step together with the type-check and the tests.
