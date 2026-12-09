---
"@stackra/repo-checks": minor
"@stackra/loyalty-kit": patch
"@stackra/search": patch
---

Dependency hygiene from the 9 Dec standards audit (STA-3936).

- `@stackra/loyalty-kit` no longer installs `@stackra/search`, and `@stackra/search` no longer installs `@stackra/tenancy`. Only their tests, and gen's test setup, import them, so both moved to `devDependencies`.
- A new repository check, `test-only-dependency`, runs in the `structure` phase of `stackra check` and in `pnpm validate`. It flags a published package that lists a `@stackra/*` package in `dependencies` when only tests import it. Source files, type-only imports, `stackra.config.ts` and gen's output all count as use. gen's test setup counts as a test.
- `@stackra/oxlint-config` peers on `@stackra/coding-standard` and `@stackra/feature-flags` for its lint plugins. ADR 0003 now allows that one link from a config package. The preset's test holds the list to those two.
- The `mobile` catalog's duplicate `@internationalized/date` pin is gone. The frontend catalog's entry is the only one.
