---
"@stackra/cli": minor
"@stackra/runway": minor
"@stackra/contracts": minor
"@stackra/app": patch
---

`@stackra/cli` no longer installs the `@stackra/app` runtime (STA-3917, owner ruling "slim the cli"). `pnpm dlx @stackra/cli` used to pull in the app runtime and everything under it (CSP, cache, database, notifications' dependencies) for a handful of names. Counted from the lockfile, the CLI's production closure drops from 450 packages (66 workspace packages, 9 of them runtime) to 244 (19 workspace packages, none runtime).

- The CLI signs dev tokens itself: `stackra dev`, `stackra dev token` and the console line of `stackra dev` use the CLI's own copy of the dev issuer's facts and signer. `@stackra/app` keeps the verifier; a parity test holds the two equal, and a CLI-made token is still checked against the app's `verifyCallToken`.
- `EdgeKvPrefix` and the `EdgeKvWriter` port moved from `@stackra/app/contracts` to `@stackra/contracts`. `@stackra/app/contracts` re-exports both, so existing imports keep working, and a driver bound to the port resolves as before; the port's manifest key is now `contracts.EdgeKvWriter`. `@stackra/runway` no longer depends on `@stackra/app`.
- A new CLI test counts `@stackra/cli`'s production dependency closure from `pnpm-lock.yaml` and fails when it holds a runtime package or grows past `CLI_INSTALL_BUDGET.packages`.

ADR 0282 is amended (2026-12-09: the slim CLI).
