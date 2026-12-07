---
"@stackra/cli": minor
---

`stackra new app:console <name> --targets web,pwa,desktop` picks an app's build targets, as ADR 0249 and the
scaffolding guide describe (STA-3664). The list is written to the app's `stackra.config.ts`, which gen reads, and the
`desktop` target adds `node` to the member's runtimes. `app:desktop` takes the flag too and always builds `desktop`.
Every other kind refuses the flag, and an unknown target or one the kind cannot build is a usage error (exit 2) that
names the targets it takes, before anything is written.
