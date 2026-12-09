---
"@stackra/gen": minor
"@stackra/vite-plugin": minor
"@stackra/contracts": minor
"@stackra/money": patch
"@stackra/cli": patch
---

`@stackra/gen` and `@stackra/vite-plugin` no longer install packages that only one path uses (STA-3932, STA-3967).

- **gen and `@stackra/seo`.** `@stackra/seo` (Satori, resvg's WebAssembly, intl-messageformat) is now an optional peer of gen, loaded only for a Fumadocs docs site through `loadDocsSiteSeo()` from `@stackra/gen/node`. `emitDocsSite` takes the loaded kit as `seo` for the Fumadocs renderer.
- **gen and `@stackra/money`.** gen no longer depends on `@stackra/money`. It evaluates `Money.of`, `Money.ofMinor` and `Money.zero` field defaults itself, over the ISO 4217 exponents, which moved to `@stackra/contracts` as `CURRENCY_EXPONENTS`. `@stackra/money` reads the same frozen table as its `CURRENCIES`. A parity test holds gen's evaluation equal to `Money`'s, value for value and refusal for refusal.
- **vite-plugin.** `@cloudflare/vite-plugin` and `@react-router/dev` are now optional peers, like `@sentry/vite-plugin` and `vite-plugin-pwa`. Only a server-rendered member loads them. Without one, the build stops with one error that names the package to add.

**Upgrade:**

- A docs member that builds a Fumadocs site adds `@stackra/seo`: `pnpm add -D @stackra/seo`.
- A server-rendered web member (`render: "server"`) adds the two Vite plugins: `pnpm add -D @cloudflare/vite-plugin @react-router/dev`.
- Code that calls `emitDocsSite(input, "fumadocs")` directly passes `seo: await loadDocsSiteSeo()`.

Counted from the lockfile, `@stackra/vite-plugin`'s production closure drops from 395 packages to 193, and `@stackra/cli`'s from 244 to 214; the install guards' budgets drop with them (`TOOLING_INSTALL_BUDGETS`, `CLI_INSTALL_BUDGET`: 220).

ADR 0003 is amended (2026-12-09, point 4: a package one path needs is an optional peer).
