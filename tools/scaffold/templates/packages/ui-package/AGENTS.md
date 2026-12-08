# AGENTS — {{PACKAGE}}

{{DESCRIPTION}} Member at `packages/{{CATEGORY}}/{{NAME}}` (`tier:lib`): a product UI package whose entries the
Stackra shell lines load (ADR 0436 decision 2).

## Where code goes

| You are writing…                                         | It goes in…                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------- |
| What the console line adds: routes, navigation links     | `src/console.tsx`, its default `register(shell)`              |
| What the landing line adds: home sections, header links  | `src/landing.tsx`, its default `register(site)`               |
| What the mobile line adds: screens                       | `src/native.tsx`, its default `register(app)`                 |
| A web part (console page, landing section)               | `src/react/<name>/<name>.tsx`, with its test in `__tests__/`  |
| A native part (screen)                                   | `src/native/<name>/<name>.tsx`, with its test in `__tests__/` |
| A word any part shows                                    | `src/core/constants/{{NAME}}-messages.constant.ts`, every language |
| Isomorphic code: functions, types, constants             | `src/core/<group>/`                                           |
| A static file                                            | `assets/public/`                                              |

## Rules that fail the build

- Every user-facing word comes from `{{CONSTANT}}_MESSAGES`, in English and Arabic at least; a part never holds a
  literal string (ADR 0268 R15). Layout uses logical sides (start and end), so Arabic mirrors.
- Web parts import `@stackra/ui/react` and native parts `@stackra/ui/native`, free components only: no HeroUI Pro and no
  `@stackra-pro/*` (ADR 0469, ADR 0461). A native part never imports a web module or the DOM, and a web part never
  imports `react-native`.
- `src/react/` and `src/native/` import `src/core/`, never each other; an entry imports its own runtime's parts only.
- An entry adds and returns: no network call, no storage write and no global state at register time.
- Versions are `catalog:<name>` or `workspace:*` only; imports leaving a folder use the `#` aliases in `package.json`.

## Tasks

`pnpm turbo run <task> --filter={{PACKAGE}}` — `build`, `typecheck`, `lint`, `test`, `test:coverage`, `format`,
`format:check`, `clean`.

## PII

| Data | Where | Handling                                   |
| ---- | ----- | ------------------------------------------ |
| None | —     | This package handles no personal data yet. |
