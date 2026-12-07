# @stackra/oxlint-config

oxlint presets. A workspace's `.oxlintrc.jsonc` is
`{ "extends": ["../../../node_modules/@stackra/oxlint-config/src/<preset>.jsonc"] }` — oxlint resolves `extends`
as a file path, not a package export, so every preset stays a plain file in this package's `src/`.

| Preset             | Extends | Adds                                                                                                                                                                                                                                                                                                                          |
| ------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base.jsonc`       | —       | categories: `correctness` and `suspicious` error; `any`, unused code, cycles are errors; every `stackra/*` rule and `feature-flags/no-plan-targeting` (JS plugins loaded from source in this repository); kebab-case file names; the retired `@Injectable`/`@Inject`/`define*` imports banned; the rule-gap cheap set (below) |
| `node.jsonc`       | base    | node env                                                                                                                                                                                                                                                                                                                      |
| `boundaries.jsonc` | node    | the tier dependency rule, cross-service bans, the package entry direction (contracts, core, node/react/native, testing) and the ORM ban (`@mikro-orm/*` only in `@stackra/database`; `@stackra/model` takes `Collection`, `Ref` and `Reference`, its ORM adapters the rest; ADR 0097); the repo root extends this one         |
| `decorators.jsonc` | node    | DI tier: `consistent-type-imports` off, `new-cap` relaxed for decorator factories                                                                                                                                                                                                                                             |
| `react.jsonc`      | base    | react + jsx-a11y plugins, hooks rules                                                                                                                                                                                                                                                                                         |

## The rule-gap cheap set (stackra-229, owner D11)

All at `error` in `base.jsonc` (rule-gap list N-1 to N-10, notes `handover/testing/rule-gap-list.md`):

| Row  | Rules                                                                                                                                                                                                                                                                                                                                                                                    | Where                                                                                       |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| N-1  | `stackra/one-declaration-per-file` off for single-file CLIs                                                                                                                                                                                                                                                                                                                              | `tools/scripts/*.mjs`, `.agents/hooks/*.mjs` and their `.claude/hooks/*.mjs` links, `.opencode/plugins/**`; root `pnpm lint:root` |
| N-2  | `react` and `jsx-a11y` plugins (their correctness rules), `react/rules-of-hooks`, `react/jsx-no-target-blank` at error, `react/exhaustive-deps` error (B-1); `jsx-a11y/prefer-tag-over-role` off until stackra-233                                                                                                                                                                       | every `**/*.tsx`                                                                            |
| N-4  | `typescript/ban-ts-comment` (`ts-ignore` and `ts-nocheck` banned, `ts-expect-error` banned outside tests and allowed with a description in tests), `typescript/prefer-ts-expect-error`                                                                                                                                                                                                   | everywhere                                                                                  |
| N-7  | `array-callback-return`, `no-self-compare`, `no-fallthrough`, `no-unreachable-loop`, `no-useless-assignment`, `no-loop-func`, `no-constructor-return`, `no-sequences`, `no-empty`, `no-useless-return`, `oxc/no-accumulating-spread`, `typescript/no-dynamic-delete`, `no-invalid-void-type`, `no-empty-object-type`, `no-empty-interface`, `unified-signatures`, `prefer-for-of`        | everywhere                                                                                  |
| N-8  | `prefer-const`, `import/no-duplicates`, `typescript/no-import-type-side-effects`, `typescript/no-inferrable-types` (properties ignored), `unicorn/prefer-set-has`, `prefer-array-find`, `text-encoding-identifier-case` (off in data-transfer and fiscal, whose contracts carry `utf-8`), `prefer-at`, `consistent-date-clone`, `prefer-type-error`, `no-useless-promise-resolve-reject` | everywhere                                                                                  |
| N-9  | `react/button-has-type`, `no-array-index-key`, `no-object-type-as-default-prop`, `jsx-no-useless-fragment` (expressions allowed)                                                                                                                                                                                                                                                         | every `**/*.tsx`                                                                            |
| N-10 | `no-console`                                                                                                                                                                                                                                                                                                                                                                             | off for tools, agent hooks (and their `.claude/hooks` links), editor plugins, package `scripts/`, apps and workers |

## The B group: B-1 to B-8 (stackra-230 to stackra-234, owner D11)

| Row | Change                                                                                                                                      | Where                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| B-1 | `suspicious` category and `react/exhaustive-deps` at `error`: no warn level is left, because a member's `oxlint .` never fails on a warning | everywhere; `no-array-reverse` off in tests  |
| B-2 | `unicorn/no-array-sort` (`allowExpressionStatement`: a bare `x.sort();` passes)                                                             | everywhere but tests                         |
| B-5 | `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone`, `unicorn/prefer-spread`                       | everywhere                                   |
| B-3 | `unicorn/numeric-separators-style`, `switch-case-braces`, `prefer-string-replace-all`, `catch-error-name`; `number-literal-case` stays off  | everywhere                                   |
| B-4 | `typescript/method-signature-style` set to `property`: a method signature is checked bivariantly                                            | everywhere                                   |
| B-6 | `eqeqeq` (`smart`); `no-param-reassign` (props), `react/display-name`, `react/only-export-components`                                       | eqeqeq everywhere, the rest on `.tsx`        |
| B-8 | `react/jsx-no-literals` (`ignoreProps`, punctuation in `allowedStrings`)                                                                    | `.tsx` but tests, stories and e2e            |
| B-7 | `typescript/explicit-module-boundary-types`: an exported function or class member spells its return type                                    | packages; off in apps, workers, tools, tests |

## Mail bodies (STA-2582)

`react/no-danger` is at `error` in every `**/*.mail.tsx`: a mail body never writes `dangerouslySetInnerHTML`. HTML a
tenant or a client wrote (a branch's note, an editor's message) goes into a mail through `useMail().richText(html)`
from `@stackra/notifications/react`, which writes back only what `@stackra/csp`'s `sanitizeHtml` keeps.

`toSorted` and `toReversed` are ES2023 and the TypeScript base lib is ES2022, so a TypeScript site that sorts or
reverses an array it just built carries `oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here,
...`; the Node-only `.mjs` tools use `toSorted`. When the lib moves to ES2023, those disables become `toSorted()`. The
same holds for byte-level `charCodeAt` (a binary string), text hashes and deliberate JSON round trips (the wire shape):
they keep their form with a reason. `prefer-spread`'s autofix turns a typed-array `.slice()` into a `number[]`; copy a
typed array with `new Uint8Array(x)` instead.

B-3 (stackra-231) is the autofix sweep. `number-literal-case` stays off: it wants uppercase hex digits and oxfmt prints
them lowercase, so the two would fight. `catch-error-name` wants `error`; where an outer `error` is in scope, name the
parameter with an `Error` suffix (`caughtError`, `readError`), which the rule accepts and which does not shadow. Never
run its `--fix`: it renames to `error` even when that shadows an outer `error`, which silently rebinds the outer name.

B-4 (stackra-232) closes the bivariance hole on ports: a method signature (`find(id: string): Promise<T>`) is checked
bivariantly even under `strictFunctionTypes`, so a driver could take a narrower argument than its port promises. Write
members as properties (`find: (id: string) => Promise<T>`), in module augmentations too. oxlint has no autofix for it;
a class method still implements a property member, so only the type side changes.

B-6 and B-8 (stackra-233) are the React hygiene rows. A component never reassigns a prop: a localized default is a new
const (`const label = labelProp ?? t(UI_KEYS...)`). `no-param-reassign` stays off outside `.tsx`, where domain services
mutate the record they own and the CLI parsers move a cursor. User-facing JSX text is a lang key in the seven locales;
the apps keep theirs in the file's `STRINGS` constant until they adopt @stackra/i18n, and token names or glyph
specimens are expressions. A compound built as `Object.assign(Root, parts)` keeps a reasoned file-level disable of
`only-export-components`: its export is the root function, which React Refresh takes as a component. The `Field` table
(`Object.freeze`) is not, so its parts live in their own files. `jsx-a11y/prefer-tag-over-role` is decided off for all
110 sites: `role="status"` live regions (`<output>` is not announced reliably), React Native views and house components
(no tag), non-form groups (a fieldset adds form semantics) and the `<kbd role="img">` spoken-name pattern.

B-7 (stackra-234) makes a package's public surface explicit: an exported function, and a public method of an exported
class, spells its return type, so the `.d.ts` is stable, declaration emit stays fast and an API change shows in the
diff. A component returns `ReactElement` (`ReactElement | null` when it can render nothing); a panel override returns
its base's node (`Built<TableNode>`); a Pulumi helper returns an object type of its resources; a zod factory names its
schema type (`z.ZodEnum<z.core.util.ToEnum<CurrencyCode>>`). Apps, workers, repo tools, a package's build scripts,
tests, stories and e2e specs are off. A generic schema factory whose zod type would only restate zod internals
(`tableInput`) keeps a reasoned disable.

`decorators.jsonc` needs no new wiring: `boundaries.jsonc` already applies its `new-cap` and `no-extraneous-class`
settings to every package and app file, and keeps `consistent-type-imports` on (ADR 0005 d5). N-5 (the
`no-explicit-any` disable ratchet) and N-6 (the duplicate-export `PENDING` list, shrink-only) live in
`tools/scripts/` and run in `pnpm validate`.

## JS plugins

`base.jsonc` loads house rules shipped as oxlint JS plugins through two loaders in `src/plugins/`. Inside this
repository a loader imports the plugin's source file by a relative path; Node strips the types, so a lint run needs no
built dist and the root `lint` task keeps no `^build` dependency (ADR 0421). Under `node_modules` that path points
nowhere, so the loader imports the published package's built plugin instead. A plugin's source imports values only by
relative `.ts` paths; a `#...` subpath import would not resolve outside a bundler.

| Loader                          | Source inside the repository                                                   | Package outside it            | Rules                                |
| ------------------------------- | ------------------------------------------------------------------------------ | ----------------------------- | ------------------------------------ |
| `src/plugins/stackra.mjs`       | `developer/coding-standard/src/core/constants/stackra-plugin.constant.ts`      | `@stackra/coding-standard`    | all 17 `stackra/*` rules, at `error` |
| `src/plugins/feature-flags.mjs` | `state/feature-flags/src/lint/constants/feature-flags-lint-plugin.constant.ts` | `@stackra/feature-flags/lint` | `feature-flags/no-plan-targeting`    |

`presets.test.ts` checks that `base.jsonc` turns on every rule `STACKRA_PLUGIN` registers. A new rule in
`@stackra/coding-standard` is added to `base.jsonc` in the same change.

`@stackra/coding-standard` and `@stackra/feature-flags` are peer dependencies, so a repository outside this one
installs them and the loaders find their built plugins (ADR 0421 decision 3).
