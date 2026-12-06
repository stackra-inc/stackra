---
"@stackra/repo-checks": minor
---

`stackra validate --repository` passes in a new app of every starter profile (`minimal`, `internal`, `full`). The
layout rule's required root entries are now per template (`LAYOUT_REQUIRED`): the stackra template requires only
`README.md` and `AGENTS.md`, with `.agents/` and `docs/` allowed but not required, and the neutral template still
requires `.agents/` and `docs/`. A repository can require more of itself in package.json `stackra.layout.required`
(core requires `.agents` and `docs` this way). A repository whose `.agents/agents.yaml` names no `template` (every app `stackra create` writes) is held to
the stackra template (`DEFAULT_LAYOUT_TEMPLATE`), not the neutral one, and Flow's root config file is no longer read: Flow is
retired, so its preset no longer picks the template. The new default allows every neutral entry, so no repository gets
a new finding. `.flow/`, Flow's root config file and the `@stackra/flow-preset` template name stay allowed for this release
only and are deprecated. The JSON-config rule holds a starter overlay source (a file under `starter/<profile>/` in a
repository with `stackra.starter.yaml`) to the rule of the path `stackra create` writes it to, so an overlay source
such as `starter/minimal/.claude/settings.json` needs no `.overlay` rename.
