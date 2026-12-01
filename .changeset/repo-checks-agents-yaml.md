---
"@stackra/repo-checks": minor
---

The layout check reads the repository template from `.agents/agents.yaml`'s `template` (falling back to
`flow.config.json`'s preset) and requires `.agents` instead of `flow.config.json`; the constitution lives at
`.agents/constitution.md`.
