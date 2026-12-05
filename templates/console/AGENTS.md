<!--
Stackra file contract:
Purpose: the rules an agent follows in @stackra/stackra-console, the stackra/console@0 shell line.
Boundary: this member only.
Runtime: docs
Governing contract: ADR 0436 (amendment of 2026-12-04); ADR 0469; ADR 0481.
-->

# AGENTS — @stackra/stackra-console

The Stackra console shell line `stackra/console@0` at `templates/console` (`tier:app`, ADR 0436 and 0481 as amended
on 2026-12-04).

## Rules that fail the build

- No product identity: names, hosts, themes, packages and the API base come from the startup record.
- Screens are the bundles'; the shell owns the chrome, the boot, the navigation, the sign-in slot and the import map.
- Free components only (`@stackra/ui`); no HeroUI Pro and no `@stackra-pro/*` (ADR 0469;
  `src/__tests__/free-components.test.ts`).
- Removing a specifier from `SHARED_MODULES`, or changing a shared package's major, breaks every built bundle: on a
  released major it is a new line.
- The development sign-in runs on loopback hosts only (`src/constants/loopback-hosts.constant.ts`); never widen it.
- Versions are `catalog:*` or `workspace:*` only; imports that leave a folder use `#src/*`; tests sit in `__tests__/`.
- User-facing text never names the engine behind the services.

## Tasks

`pnpm turbo run <task> --filter=@stackra/stackra-console`: `dev`, `build`, `preview`, `typecheck`, `test`, `lint`,
`format`, `format:check`, `clean`.

## PII

| Data                    | Where                       | Handling                                                                     |
| ----------------------- | --------------------------- | ---------------------------------------------------------------------------- |
| A development session token | the tab's `sessionStorage` | dev only, loopback only; gone when the tab closes; never in a URL or a log |
