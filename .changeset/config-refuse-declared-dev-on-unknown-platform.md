---
"@stackra/config": minor
---

Breaking for an existing self-hosted image that declares `dev` or `test`: it now stops booting. `readEnvironment` refuses a declared `dev` or `test` on a platform that is no developer machine and no known deployment, such as an image without infra metadata (before, only an unset variable was refused there, so a variable copied from a laptop made the image run as `dev` with memory stores, dev sign-in and an unbound audit trail). To fix an image that stops: set `STACKRA_ENVIRONMENT` to `preview`, `staging` or `production` in its runtime. The refusal says the same and names the platform's own reported values. A developer machine, a local test run, a deployed platform, and a call with no platform at all read the variable exactly as before. The README and the reader's file header now say exactly how a developer machine is decided (cloud `local` and name `local`, or name and type `test`), and that those values come from the platform's metadata, so a writer of that metadata must never give a deployment those values.

Upgrade entry: `config-declared-dev-refused`
