---
"@stackra/contracts": minor
"@stackra/runway": patch
"@stackra/vite-plugin": minor
"@stackra/cli": patch
---

`@stackra/vite-plugin` no longer installs `@stackra/runway` (STA-3931). It used runway for one type, `DevServerOptions`, which now lives in `@stackra/contracts`; `@stackra/runway/node` re-exports it, so existing imports keep working. Counted from the lockfile, the Vite plugin's production closure drops from 453 packages (15 workspace) to 395 (13 workspace); runway's is 67 (6 workspace), none of them runtime.

- `DevServerOptions` moved from `@stackra/runway/node` to `@stackra/contracts`. Import it from `@stackra/contracts`; the runway re-export stays for one release.
- A new guard beside the CLI's (STA-3917) counts the production install closures of `@stackra/runway` and `@stackra/vite-plugin` from `pnpm-lock.yaml` and fails when either holds a runtime package or grows past `TOOLING_INSTALL_BUDGETS`.

ADR 0003 is amended (2026-12-09: developer tools never install a runtime package).
