<!--
Stackra file contract:
Purpose: the rules an agent follows in @stackra/stackra-mobile, the stackra/mobile@0 shell line.
Boundary: this member only.
Runtime: docs
Governing contract: ADR 0439; ADR 0469; ADR 0481.
-->

# AGENTS — @stackra/stackra-mobile

The Stackra mobile shell line `stackra/mobile@0` at `templates/mobile` (`tier:app`, ADR 0439 and 0481 as amended on
2026-12-04). Outside customers build on it, so it carries nothing of Figentra's.

## Rules that fail the build

- No product identity: no app id, EAS project, owner or brand in `app.json`; the runway entry sets them
  (`src/__tests__/line-contract.test.ts`).
- Free code only: no `@figentra/*`, no `@stackra-pro/*`, no HeroUI Pro, no `uniwind-pro` (ADR 0469).
- The Runway contract is fixed: `app.json`, `capabilities.json`, `eas.json` and `src/products/product-modules.ts`
  stay where they are; moving one is a new line.
- Every module and config plugin in `capabilities.json` is a dependency; a new capability is a new catalogue entry
  with its iOS usage strings and Android permissions.
- The shell's own words exist in every language of `SHELL_MESSAGES` (English and Arabic today), and every iOS
  permission prompt in `capabilities.json` has its Arabic wording in `locales/ar.json`.
- Versions are `catalog:*` or `workspace:*` only; imports that leave a folder use `#src/*`; tests sit in `__tests__/`.

## Tasks

`pnpm turbo run <task> --filter=@stackra/stackra-mobile`: `dev`, `typecheck`, `test`, `lint`, `format`,
`format:check`, `clean`.

## PII

| Data | Where | Handling |
| ---- | ----- | -------- |
| none | the shell keeps no personal data | product screens own theirs, under their own packages' rules |
