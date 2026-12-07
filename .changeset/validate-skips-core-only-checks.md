---
"@stackra/cli": patch
---

The repository checks now know whether they run in the Stackra core repository or in an app made by
`stackra create` (STA-3462). In an app, `stackra validate --repository` and `stackra duplicate-exports` compare only
the app's own packages, without core's `ALLOWED` and `PENDING` lists; the architecture map is skipped (it is core's
docs map); the test markers are checked once the app keeps `tools/scripts/test-markers.yaml`, and a committed `.only`
is a finding either way. Each skipped rule is a
`note:` line and is listed under `skipped` in the `--json` data, so a fresh app of any profile no longer fails with
core's own findings. `stackra architecture-map` skips in an app, `stackra skill-licences` skips an app that keeps no
`.agents/skills/.licences.yaml`, and `stackra duplication` explains how to add jscpd when an app does not install it
(in core, a missing jscpd is one clear error line instead of a spawn crash).
