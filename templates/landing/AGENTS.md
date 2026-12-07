<!--
Stackra file contract:
Purpose: the rules an agent follows in @stackra/stackra-landing, the stackra/landing@0 shell line.
Boundary: this member only.
Runtime: docs
Governing contract: ADR 0436 (amendments of 2026-12-04 and 2026-12-08); ADR 0440; ADR 0469; ADR 0481.
-->

# AGENTS — @stackra/stackra-landing

The Stackra landing shell line `stackra/landing@0` at `templates/landing` (`tier:app`, ADR 0436 and 0481 as amended
on 2026-12-04, ADR 0436 as amended on 2026-12-08).

## Rules that fail the build

- No product identity: names, hosts, themes, packages and content come from the startup record and the bundles.
- Pages are documents or the bundles'; the shell owns the chrome, the boot, the header and the import map.
- Free components only (`@stackra/ui`); no HeroUI Pro and no `@stackra-pro/*` (ADR 0469;
  `src/__tests__/free-components.test.ts`). A landing page is public: no session, no sign-in, no credential.
- Removing a specifier from `SHARED_MODULES`, or changing a shared package's major, breaks every built bundle: on a
  released major it is a new line.
- The chrome's words live in `LANDING_MESSAGES`, in English and Arabic; never write a user-facing string in a
  component. Layout uses logical sides, so an Arabic page mirrors.
- Versions are `catalog:*` or `workspace:*` only; imports that leave a folder use `#src/*`; tests sit in `__tests__/`.
- User-facing text never names the engine behind the services.

## Tasks

`pnpm turbo run <task> --filter=@stackra/stackra-landing`: `dev`, `build`, `preview`, `typecheck`, `test`, `lint`,
`format`, `format:check`, `clean`.

## PII

| Data | Where | Handling                                                                     |
| ---- | ----- | ---------------------------------------------------------------------------- |
| None | —     | a public page; the startup record holds public data only, and nothing is stored |
