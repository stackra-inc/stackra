# tools/scaffold

`templates/` holds one folder per template kind; `stackra new` (`pnpm new`) renders them through its `scaffold` function. A service is not here: `stackra new service` writes it from the CLI's own `serviceTemplate`. Kinds are decided in
ADR 0126, and every member comes out in the programming model v3 shape (ADR 0294 rule R12, ADR 0295): `stackra.config.ts`,
one root module, no authored `main.ts` or entry barrel; the docs app has `stackra.config.ts` but no module (its
site is `src/config/docs.config.ts`, ADR 0002 amendment of 2026-10-27), and the tooling presets are exempt. Usage is in
`apps/docs/src/docs/guides/scaffolding.mdx`; the group tables are in `@stackra/repo-checks`.

| Kind          | Template                             | Lands in                     |
| ------------- | ------------------------------------ | ---------------------------- |
| `package`     | `packages/package` + entries, `data` | `packages/<category>/<name>` |
| `ui-package`  | `packages/ui-package` + `ui-entries` | `packages/<category>/<name>` |
| `tooling`     | `packages/tooling`                   | `packages/tooling/<name>`    |
| `app:console` | `apps/console`                       | `apps/<name>`                |
| `app:mobile`  | `apps/mobile`                        | `apps/<name>`                |
| `app:desktop` | `apps/desktop`                       | `apps/<name>`                |
| `app:docs`    | `apps/docs`                          | `apps/<name>`                |

`packages/entries/<entry>/` holds the folder of one optional package entry (`react`, `native`, with `--entries`), and
`packages/data/` the module's `src/node/database/` folders (with `--data`). `packages/ui-entries/<entry>/` holds one
entry of a product UI package (`console`, `landing`, `native`; all three by default, `--entries` picks some), which
`UI_PACKAGE_ENTRIES` in `@stackra/cli` lists with the file each export names and the dependencies each adds. The generator writes the package's
`exports`, one per entry that has a file, each naming that file until gen writes the entry barrels (STA-339), and its
`imports` aliases.

Tokens, replaced in file contents and path names: `{{NAME}}`, `{{PACKAGE}}` (the npm name: `@figentra/<name>` for an
app in core, the product's name in a product, as `memberNaming` gives it), `{{PASCAL}}`, `{{TITLE}}`, `{{DESCRIPTION}}`,
`{{PORT}}`, `{{CATEGORY}}`, `{{CAMEL}}` (camelCase), `{{CONSTANT}}` (CONSTANT_CASE), and `{{ENTRIES}}` (the package's tsdown entry map, one public file per export). Other `{{ … }}` text (JSX) is
left alone. `DESCRIPTION` and `TITLE` are JSON-escaped in `.json`/`.jsonc` files. The target repo's `LICENSE` is
copied into new packages and tooling only (apps and services are UNLICENSED, ADR 0195), and the result is formatted with oxfmt
(the target's own install when it has one). Each kind names the `pnpm-workspace.yaml` glob that covers it
(`apps/*`, `packages/*/*`); when no glob of the target covers the new member, `stackra new` adds it, so an app made by
`stackra create`, which lists no `apps/*`, takes its first app member (STA-3470). A member rendered into a product
carries none of core's repository links.

The build of `@stackra/cli` copies these templates to `dist/scaffold-templates` and renames each `package.json` there
to `package.json.tmpl`, so the published tarball holds no nested manifest (publint, in the release gate, refuses one
that carries `exports` or `imports`; STA-3711); the generator writes it back as `package.json`. Keep the name
`package.json` here: knip reads the docs template as a workspace.

Template files hold tokens, so they are not valid TypeScript: oxfmt and oxlint skip `tools/scaffold/templates/**`.
To change a kind, edit its template, then run the `@stackra/cli` tests
(`pnpm --filter @stackra/cli test`, which hold `src/node/scaffold/functions/__tests__/scaffold.test.ts`).
