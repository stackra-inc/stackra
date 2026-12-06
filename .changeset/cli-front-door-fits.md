---
"@stackra/cli": minor
---

`stackra`, `stackra --help` and `stackra help` fit the workspace they run in (STA-2872). Outside the Stackra core
repository the page leaves out that repository's own checks (cycles, duplication, doc-standard, the testbed, the
consumer gate, …); everywhere it leaves out what scripts and agent clients run (`mcp`, `mcp exec`, `mcp sync`,
`agents sync`, `agents check`) and the commands that act on something the workspace lacks: smoke, preview serve,
mobile onboard, `eas-preflight` and `app-native-deps` without the surfaces or mobile app they need, seed-pack without
`seed-packs/`, and the search, settings, audit and operator commands without their package. A last line counts what
was left out, and `stackra help --all` (or `stackra --help --all`) lists every command. Nothing is hidden: each command
still runs by name, shows its own `--help` and stays in `stackra --help --json`.
