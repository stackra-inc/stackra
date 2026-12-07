---
"@stackra/cli": patch
---

`stackra eas-preflight` with no step, an unknown step, or `record` without a known `--platform` is now a usage error
(exit 2) that names the `stackra eas-preflight` usage; it exited 1 with the old `pnpm eas:preflight` text. The README
now lists `create`, `dev token`, `dev secrets init`, the `db` commands, `console`, `audit verify`, `constitution` and
`row-security-declarations`, the flags the matrix found undocumented, the global flags (`-V` is the version, `-v` is
verbose), what `--json` does on a streaming command, and every exit code (3 for `mobile onboard`, 73 and 75 for
`testbed`, the deliberate 0 of the retired spec commands) (STA-3462).
