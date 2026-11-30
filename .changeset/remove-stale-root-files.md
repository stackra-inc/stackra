---
"@stackra/infra-testbed": patch
"@stackra/repo-checks": minor
---

The testbed box agent takes a project's pnpm install flags from `TESTBED_DEFAULTS.installArgs` (core and stackra leave
out `@figentra/mobile` and `@figentra/playground`, the two Uniwind Pro members) and no longer reads a
`.testbed/install-args` file from the workspace. The layout check's `neutral` and `stackra` templates no longer allow a
root `STATE.md` or `.testbed`; a repository that still keeps one declares it in its package.json `stackra.layout.allow`
(STA-2940).
