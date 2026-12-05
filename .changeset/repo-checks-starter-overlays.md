---
"@stackra/repo-checks": minor
---

The JSON-config rule of `stackra validate` holds a starter overlay source to the rule of the file it becomes: in a
repository with `stackra.starter.yaml` at the root, a file under `starter/<profile>/` is checked as the path after
that prefix, which is where `stackra create` writes it. An overlay source such as `starter/minimal/.claude/settings.json`
therefore passes without a `.overlay` rename, and one whose target the rule refuses is still reported under its own
path. The two allow-list entries for the retired Flow preset package's surfaces are removed (the package is gone);
the `.flow/` and flow.config.json entries are deprecated and stay for this release only.
