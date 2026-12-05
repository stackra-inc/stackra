---
"@stackra/cli": patch
---

`stackra gen` writes `.claude/launch.json` and the `dev: …` tasks of `.vscode/tasks.json` in the formatter's exact
layout (gen's `formatJson`, as for the manifests): a short array such as `runtimeArgs` stays on one line. A freshly
created app's `stackra check` no longer fails its format phase on gen's launch file. A file whose content is current is
still never rewritten.
