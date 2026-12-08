# {{PACKAGE}}

{{DESCRIPTION}}

**Tier:** `tier:lib` (`packages/{{CATEGORY}}/{{NAME}}`). A product UI package: one package whose entries put the
product's screens into Stackra's shell lines (ADR 0436 decision 2: a product ships packages, the lines ship the apps).

## Entry points

| Import                     | Loaded by                                                                  | Source             |
| -------------------------- | -------------------------------------------------------------------------- | ------------------ |
| `{{PACKAGE}}/console`      | the console line (`stackra/console@0`), from `surfaces.console.packages`   | `src/console.tsx`  |
| `{{PACKAGE}}/landing`      | the landing line (`stackra/landing@0`), from `surfaces.landing.packages`   | `src/landing.tsx`  |
| `{{PACKAGE}}/native`       | the mobile line (`stackra/mobile@0`), from `mobile.<app>.packages`         | `src/native.tsx`   |
| `{{PACKAGE}}/assets/*`     | anyone: static files at the package root (ADR 0234)                        | `assets/`          |

The package has the entries it was made with (`stackra new ui-package <name> --entries console,native,landing`, all
three by default); the table lists every one a UI package can have. Each entry's default export is
`register(registry)`: the line calls it once at start and the entry adds its routes, links, sections or screens.

To turn an entry on, list the package in the app's root `runway.yaml`:

```yaml
surfaces:
  console:
    shell: stackra/console@0
    packages: ["{{PACKAGE}}"]
  landing:
    shell: stackra/landing@0
    content: content/landing
    packages: ["{{PACKAGE}}"]
```

## Structure

```text
stackra.config.ts                     the member definition: static data (ADR 0295)
assets/public/                        static files
src/
├── console.tsx, landing.tsx, native.tsx   the entries: register(registry), one per surface
├── core/constants/                   {{CONSTANT}}_MESSAGES: every word the parts show, English and Arabic
├── core/functions/                   {{CAMEL}}MessagesFor(locale)
├── core/types/                       the words' type and the part of each line's registry an entry calls
├── react/<part>/                     web parts (console and landing), on @stackra/ui/react
└── native/<part>/                    native parts, on @stackra/ui/native
```

The example parts (a console page, a home page section, a mobile screen) are there to replace. Their words live in
`{{CONSTANT}}_MESSAGES`, so every part reads Arabic on an Arabic page and mirrors right to left; add a language there
with every English key, and the test fails on a missing word.

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
