# Package templates

| Kind      | Lands in                         | Name                       | Tier          | Shape                                                        |
| --------- | -------------------------------- | -------------------------- | ------------- | ------------------------------------------------------------ |
| `package` | `packages/{{CATEGORY}}/{{NAME}}` | `@stackra/{{NAME}}`        | `tier:lib`    | v3: `stackra.config.ts`, entry folders, no stubs             |
| `tooling` | `packages/tooling/{{NAME}}`      | `@stackra/{{NAME}}-config` | `tier:config` | presets that ship data; `.`, `./base`; exempt from v3 (R12)  |

`package/` is the base every library gets, in the programming model v3 shape (ADR 0294 rule R12, decision 15):
`stackra.config.ts` (`definePackage({})`), `assets/` (`public/`, `lang/`), and `src/contracts/` (the leaf), `src/core/`
and `src/testing/`, each holding a README. Like the CLI's own package template it writes no source: no config class
and no root module (a member with none is one module keyed by its folder, ADR 0305 rule 15), since a class in a kind
file must extend its kind base, or oxlint and gen refuse it (lesson L156).

No entry barrel or test config is authored: the barrels are generated (ADR 0294 decision 15), and `vitest.config.ts`
is gen's shim, which core's `.gitignore` hides. `tsdown.config.ts` is in the merge form gen keeps (it spreads
`./.stackra/tsdown.config`) with no entry yet; `exports` holds only `./assets/*`. An entry is exported with its first
file, and its `exports` key and tsdown entry are added together.

`entries/<entry>/` adds an optional entry (`react`, `native`) with `--entries react,native`. `data/` adds the module's
`src/node/database/{migrations,factories,seeders}/` with `--data`, for a package that owns models.
