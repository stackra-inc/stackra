---
"@stackra/cli": minor
---

`stackra new service` writes the minimal member `runway.yaml` the template ships (A55): an editor schema line
pointing at the installed `@stackra/runway/schema/service.json` (two folders up, so it works offline and matches the
installed version), the house header, `version: 3`, `environments: {}` (the one key the schema requires) and a
commented example of a dedicated cache, a secret name and production sizes. The empty `requires: {}` and
`secrets: []` keys are gone: every reader already treats an absent key as empty, so nothing changes at run time. A
test holds the output byte for byte to a fixture, so the scaffold and the template's copy cannot drift silently.

Compatibility: `--over` still never rewrites an existing `runway.yaml`; only new services get the new file.
