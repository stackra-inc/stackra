# @stackra/coding-standard

The Stackra house lint rules, shipped as one oxlint JS plugin named `stackra`. They check the code conventions
(ADR 0128, 0129) and the programming model v3.1 grammar (ADR 0294, 0305) that oxlint's built-in rules cannot.

**Tier:** `tier:lib` (`packages/developer/coding-standard`). No workspace dependency and no runtime dependency: the
plugin is plain objects and pure functions over the syntax tree oxlint hands it.

## Use it

Add the plugin to an oxlint config and turn on the rules you want. The plugin registers rules; it enables none.

```jsonc
{
  "jsPlugins": ["@stackra/coding-standard"],
  "rules": {
    "stackra/base-matches-suffix": "error",
    "stackra/lines-between-class-members": "error",
    "stackra/one-declaration-per-file": "error",
  },
}
```

Run `oxlint --fix` to apply the autofixes. The rules take no options.

In this repository the oxlint base preset (`@stackra/oxlint-config`) loads the plugin from its source file and turns
every rule on at `error` (ADR 0421), so lint needs no built dist. Other repositories load the built package as above.

Two rules are the declared exceptions: `no-raw-throw` and `no-silent-catch` are off in the preset, because the
repository still held 2,305 raw throws and 197 silent catches when the guard landed. `stackra error-ratchet`, a step of
`pnpm validate`, runs both over every workspace member and holds each member to its number in
`tools/scripts/error-ratchet.baseline.yaml`: a new site fails, a fixed one fails until the same change lowers the
number with `stackra error-ratchet --write`, and the numbers never rise (ADR 0232 amendment of 2026-12-09, STA-3950;
the burn-down is STA-3959). Each rule moves to `error` in the preset when its baseline is empty. Gen's emitted code is
checked by gen's `emitted-lint.test.ts`, because the rules exempt generated code.

## Entry points

| Import                     | Holds                                                          |
| -------------------------- | -------------------------------------------------------------- |
| `@stackra/coding-standard` | `STACKRA_PLUGIN` (also the default export, which oxlint loads) |

The package has the one entry `.` (ADR 0127, 2026-10-24 note). Until `stackra gen` writes the entry barrels
(STA-339), the export names the plugin's file.

## Rules

| Rule                          | Checks                                                                                                                                                                                                        | Fix | Source               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | -------------------- |
| `aws-client-options` | An AWS SDK v3 client (`new S3Client(...)`, `new KMS(...)`, from a static or dynamic `@aws-sdk/client-*` import) is built with `awsClientOptions({ timeout })` from `@stackra/transport`, as its options or spread into them (tests, doubles, generated code and tooling are exempt; packages only in the preset) | no | ADR 0260 (amendment 2026-12-09, O6), STA-3923 |
| `base-matches-suffix`         | A class in `<name>.<kind>.ts` extends that kind's base (`cancel-order.action.ts` extends `Action`)                                                                                                            | no  | ADR 0294 R3, STA-338 |
| `lines-between-class-members` | One blank line between class members                                                                                                                                                                          | yes | ADR 0294 R9, STA-338 |
| `multiline-decorator-options` | Decorator and base-factory option objects with 2+ properties put one property per line                                                                                                                        | yes | ADR 0294 R9, STA-338 |
| `no-empty-decorator`          | No `@X()` or `@X({})`: write `@X` or drop it; `Setting`, `Step`, `Journaled` and `Visibility` must be called                                                                                                  | no  | ADR 0294 R6, STA-338 |
| `no-kind-decorator`           | No decorator named after a kind (`@Action`) or retired (`@Injectable`, `@Inject`, `@Cron`)                                                                                                                    | no  | ADR 0294 R6, STA-340 |
| `no-parameter-decorator`      | No decorator on a parameter; the parameter type names the dependency                                                                                                                                          | no  | ADR 0294 R6, STA-340 |
| `one-declaration-per-file`    | A file exports one declaration (an enum's const and type count once; re-exports do not count)                                                                                                                 | no  | ADR 0305 r10-13      |
| `no-empty-module`             | No `<key>.module.ts` whose class states nothing gen cannot derive                                                                                                                                             | no  | ADR 0305 r15         |
| `no-enum`                     | No TypeScript `enum`; use `Enum.of({ ... })`                                                                                                                                                                  | no  | ADR 0128 d1          |
| `no-event-target-after-await` | In an async React event handler (a JSX `on*` value, a parameter typed `*Event`, or a `handle*`/`on*` function with an `event`/`e` parameter), no `event.currentTarget`, `event.target` or `event.form` after the first `await`; read it into a local first | no  | ADR 0129, STA-3685   |
| `no-hash-private`             | No `#private` members; use `private`                                                                                                                                                                          | no  | ADR 0128 d3          |
| `hook-file-name`              | An exported `use<Name>` lives in `use-<name>.ts(x)`                                                                                                                                                           | no  | ADR 0128 d5          |
| `member-order`                | Static fields, decorated fields, instance fields, constructor, static methods, accessors, hooks, methods                                                                                                      | no  | ADR 0128, 0268 R1    |
| `disable-needs-reason`        | A disable comment names its rules and gives a reason after `--`                                                                                                                                               | no  | ADR 0129             |
| `docblock-shape`              | One line of TSDoc text is written `/** ... */`; a block with a tag is multi-line                                                                                                                              | yes | owner R-11           |
| `file-contract`               | Every file opens with the `Stackra file contract:` docblock: Purpose, Boundary, Runtime, Governing contract                                                                                                   | no  | owner H              |
| `no-tenant-vocabulary`        | No declaration of a `tenant` identifier outside tenancy and IAM scope code (uses allowed); use `ScopeRef`                                                                                                     | no  | ADR 0323, R-59       |
| `no-literal-radius`           | No `rounded-*` class literal or numeric `borderRadius` in apps/ and packages/design-system/; radii come from `--radius-*` tokens through `@stackra/ui`                                                        | no  | ADR 0302             |
| `no-literal-shadow`           | No Tailwind `shadow-sm`…`shadow-2xl`, `shadow-[literal]` or numeric native shadow; elevation comes from the shadow tokens                                                                                     | no  | ADR 0501             |
| `no-literal-duration`         | No `duration-<n>`, `delay-<n>`, arbitrary easing or numeric `duration`/`delay` in script; timing comes from the motion steps                                                                                  | no  | ADR 0501             |
| `no-literal-z-index`          | No `z-<n>` or numeric `zIndex`; stacking comes from the `--z-*` layers                                                                                                                                        | no  | ADR 0501             |
| `no-literal-length`           | No arbitrary `[<n>px]` or `[<n>rem]` utility, nor a numeric `fontSize`, `lineHeight`, `letterSpacing` or `borderWidth`                                                                                        | no  | ADR 0501             |
| `no-raw-env` | No named read of `process.env` or `import.meta.env` (`.X`, `["X"]`, computed, destructure); declare the name in a `Config({ schema, env })` class or with `@Secret` (configuration classes and tool configs, generated code, tooling and tests are exempt; at warn while reads migrate) | no | ADR 0173 (amendment 2026-11-04), STA-2104 |
| `no-raw-fetch` | No call of the global `fetch` (bare, `globalThis.`, `window.`, `self.`) and no handing it on as a value (`fetcher = fetch`, `options.fetch ?? fetch`); call `outboundFetch` from `@stackra/transport` with a timeout from the package's configuration. A method named `fetch` and a file's own `fetch` binding are not the global (the transport's own two files, tests, doubles, generated code and tooling are exempt; packages only in the preset) | no | ADR 0260 (amendment 2026-12-09), STA-3923 |
| `no-raw-key-literal`          | No string literal in an `icon`, `columnKey`, `routeKey` or `permission(s)` property; use the generated constant (generated files and a `*.constant.*` file's exported SCREAMING_SNAKE definitions are exempt) | no  | owner R-56, ADR 0322 |
| `no-raw-throw` | No thrown raw `Error`, `TypeError` or `RangeError` (with or without `new`), no thrown string or template, no `Promise.reject` with either, in runtime source; throw a `Refusal` or `BootError.create(...)` (tests, fixtures, stories, tooling, tool configs and generated code are exempt) | no | ADR 0232 (amendment 2026-12-09), STA-3950 |
| `no-silent-catch` | No empty `catch` block (comment-only included) and no do-nothing `.catch` handler (`() => {}`, `() => undefined`, `() => null`, `() => false`, `() => void x`); rethrow, report, log or count, or write `// stackra-allow-silent-catch: <reason>` inside it or on the line above (same exemptions) | no | ADR 0232 (amendment 2026-12-09), STA-3950 |

### What the rules do not check

- Where a file sits (`kind-path`), member roots, entries and names (`*Guard`, abbreviations): those are validator
  checks in `stackra validate --repository`.
- Whether a base resolves to a registered `@stackra/*` kind, class names (`kind_class_name`) and identities: those
  are gen checks.
- Which kinds a decorator may target (`facet-target`): it needs gen's decorator registry.

### Known limits

- `base-matches-suffix` reads names, not imports. It accepts an override's `Base<Name>` alias, a class of the same
  kind (a name ending in `PascalCase(kind)`, such as a package's config class or an `Error`) and, for a schema, a
  sibling schema imported by a relative or `#` path. Two placements are exempt by path: a driver in
  `@stackra/contracts` extends its port imported by a local path (the package sits below `@stackra/container`, so
  `Driver(port)` is out of reach), and a class with no base in a `.service.ts` file under a package's `src/testing/`
  is a test harness, not a container binding. Framework classes that build the kinds (the container itself, the action
  pipeline) disable it per line with a reason.
- A disable comment with no rule list (`// oxlint-disable-line`) may suppress its own `disable-needs-reason`
  finding, because oxlint applies the directive before reporting.
- `docblock-shape` collapses a block only when the one-line form fits the 100-column print width.

## Tasks

| Task            | Command                                                |
| --------------- | ------------------------------------------------------ |
| `build`         | `tsdown`                                               |
| `typecheck`     | `tsc --noEmit`                                         |
| `lint`          | `oxlint .`                                             |
| `test`          | `vitest run` (rules run through oxlint's `RuleTester`) |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70)        |
| `format`        | `oxfmt --write .`                                      |
| `format:check`  | `oxfmt --check .`                                      |
| `clean`         | `rm -rf dist coverage .turbo`                          |

Run one with `pnpm turbo run <task> --filter=@stackra/coding-standard`.
