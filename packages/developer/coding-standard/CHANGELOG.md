# @stackra/coding-standard

## 0.39.0

No changes in this release.

## 0.38.0

### Patch Changes

- f9d7761: Code-scanning fixes from the 9 December security audit (STA-3975, SEC-08). `htmlToText` (`@stackra/support`) and
  `richTextPlainOf` (`@stackra/ui`) strip tags and comments until nothing changes, so a nested fragment such as
  `<scr<b>ipt>` no longer leaves a tag in the text. The XLSX reader's XML check (`@stackra/data-transfer`) drops comments
  and CDATA the same way. The file-contract lint rule (`@stackra/coding-standard`) no longer backtracks exponentially on
  a long shebang line. `stackra gen` writes generated import specifiers through one escaper that also escapes `<`, `>`,
  U+2028 and U+2029; today's generated files do not change. Runway's Encore deploy tree replaces every `*` of a
  package `imports` target, as Node does. The Electron sign-in listener draws its loopback port with `randomInt`. No
  API changes and nothing to do on upgrade.

## 0.37.1

No changes in this release.

## 0.37.0

### Minor Changes

- 7743733: Two new house rules, at error under `packages/` in the base preset (ADR 0260 amendment 2026-12-09, STA-3923). `stackra/no-raw-fetch` refuses a call of the global `fetch` (bare, `globalThis.`, `window.`, `self.`) and the global handed on as a value (`fetcher = fetch`, `options.fetch ?? fetch`): call `outboundFetch` from `@stackra/transport` with a timeout from the package's configuration. A method named `fetch`, a file's own `fetch` binding, tests, test doubles, generated code and tooling are not checked. `stackra/aws-client-options` refuses an AWS SDK v3 client (`new S3Client(...)`, `new KMS(...)`, static or dynamic `@aws-sdk/client-*` import) whose options do not come from `awsClientOptions`.
  
  Upgrade note: the preset turns both rules off outside `packages/`, so an app's own code is unaffected. The call sites that existed on 2026-12-09 are listed in the preset's `LEGACY_OUTBOUND` override, which only shrinks as they move to `outboundFetch`.

### Patch Changes

- 0ed344a: New house rule `stackra/no-event-target-after-await`, at error in the base preset, so every member app's `oxlint .`
  gets it. In an async React event handler it reports `event.currentTarget`, `event.target` and `event.form` read
  after the first `await`: React clears them once the handler yields, so `new FormData(event.currentTarget)` after an
  `await` reads `null` and throws. Read the form into a local before the first `await` (STA-3685).

## 0.36.1

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

### Minor Changes

- 9648943: The migration DSL now drops and renames through expand and contract steps, so zero-downtime removals no longer need raw `schema.sql` (STA-1406, ADR 0159 decision 3). `t.dropColumn(column, { after, type })`, `t.finishRenameColumn(from, to, { after, type })`, `schema.finishRename(from, to, { after })` and `schema.drop(table, { after })` are contract steps: each opens its transaction with a release gate that refuses the migration while the migration named in `after` was applied under the release this run applies, or while the run of another release that finished last does not hold `after`, and `after` becomes one of the migration's edges, so gen orders the two and refuses an unknown id. `stackra db migrate --release <id>` (else `STACKRA_RELEASE`, else the checkout's commit) names the deploy's release, records it on each `schema_migrations_history` row (new `release_id` column) and, outside dev, preview and test, sets `stackra.migrate_from_version` and `stackra.migrate_release`; a retried deploy of the same release and a run naming no release are refused, and so is every later release while the run of another release that finished last does not hold `after`, which covers a failed deploy (each named forward-only run that applies every pending file records its release and when it finished in the new `schema_migrations_releases` table, so a failed deploy never counts as serving) and a rollback (an older release finishing a run again holds the step until a release holding `after` finishes last). "Finished" means the migrate run completed, so the pipeline runs `stackra db migrate` right before it rolls the release out. A run that would apply `after` and the contract step together is refused before any change, and a forward-only run naming no release is refused before any change on a database that already has applied migrations only while a pending file holds a contract step, with a message that says to pass `--release <version or commit>` or set `STACKRA_RELEASE`; plain additive files apply with no release named as before; the gate passes on a fresh database and wherever Encore's runner or a test applies the files. The data gate and every backfill batch run with `row_security` off, so a role that row-level security would filter, or one without SELECT on the table, fails with a refusal naming both causes instead of counting no rows. `t.renameColumn(from, to, { type })` adds the new, nullable column (no default, generation or NOT NULL) with a `trg_<table>_<from>_<to>` trigger that keeps both names equal on every write, and `schema.rename(from, to)` renames a table and leaves a `security_invoker` view under the old name, so the release before the rename keeps reading and writing. `t.check(name, expression)` adds `ck_<table>_<name>` (`NOT VALID` plus a validation step on an existing table), `t.exclude(name, elements, options)` adds an `ex_<table>_<name>` exclusion constraint to a new table, `t.timeRange(name)` is a `tstzrange` column, and `t.dropIndex` and `t.dropCheck` drop what an earlier migration built, each with a dev inverse.
  
  The new `Backfill` kind (`database/backfills/<name>.backfill.ts`) is the data half of a contract step: `Backfill({ key, table, pending, set?, by?, batch?, pause? })` runs in keyset batches through `runBackfill(type, session)` or `backfill(type, { maxBatches })` from `./node`, moving its cursor in each batch's transaction, pausing between batches, and keeping its progress in the new `database.backfill_runs` ledger (migration `database.0009_create_backfill_runs`), so a queue job runs a slice and queues itself again until it is finished. `pending` and `set` are one-line SQL fragments of the declaration (no `;`, `?` or `$$`), composed into the batch statements once when the class is declared; every value a run handles (the key, the cursor, the batch's keys and size, an error's code) is a bind parameter: a `BackfillSession` runs `query(sql, params)` with `?` placeholders (an array fills an `in (?)` list, as MikroORM's `execute(sql, params)` does), and `apply(batch)` writes through `batch.execute(sql, params)`, with `batch.where` (`"id" in (?)`) and `batch.params` (`[keys]`) selecting the batch's rows. `schema.requireBackfill(key, { table, pending })` refuses a contract step while any row is still pending. Gen, the `base-matches-suffix` lint table and the module-group check know the `backfill` kind.

## 0.34.0

### Patch Changes

- 5ef9f71: `@stackra/console` gains shared option sets: a class extending `OptionSet` declares `@Option` fields once, and each
  command that takes them writes `@Options(SomeOptionSet) flags = new SomeOptionSet();`. The command keeps its own name,
  its help lists each shared flag once, a run fills the set instance on the field, and a flag the set shares with another
  option of the command is a `ConsoleDeclarationError`. `CommandField` gains an optional `set` (the command field holding
  the set). The new kind `option_set` (`<name>.option-set.ts`, `<Name>OptionSet`) joins the field-carrying kinds of
  `@stackra/validation`, gen's kind tables and the coding standard's `base-matches-suffix` table (STA-2924).
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.

## 0.33.1

No changes in this release.

## 0.33.0

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.1

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.2

No changes in this release.

## 0.17.1

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.4

No changes in this release.

## 0.14.3

No changes in this release.

## 0.14.2

No changes in this release.

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.1

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

### Minor Changes

- 33c1abd: New house rule `stackra/no-raw-env` (ADR 0173 amendment 2026-11-04, STA-2104): a named read of `process.env` or
  `import.meta.env` outside configuration classes, generated code, tooling and tests is reported, so every name is
  declared once in a `Config({ schema, env })` class or with `@Secret`. The base preset turns it on at `warn` while the
  current reads migrate; it moves to `error` with the last one.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.1

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

### Minor Changes

- c9cf778: Add the `approval-condition` kind to the `base-matches-suffix` table (STA-1724, ADR 0509).

### Patch Changes

- 9c8d108: Packages contribute console commands, and gen collects them per member (STA-1731). `@stackra/console` audits a
  command declared `audit: true` through the `CommandAudit` port (refused before it runs when no sink is ready; secret
  values redacted). gen records commands in the manifest, merges hosted packages' commands, refuses
  `command_collision`, and writes `#stackra/commands` and a console entry that `stackra console <member>` runs. First
  commands: `db:migrate`, `db:rollback`, `db:status`, `db:seed`, `tenant:list`, `tenant:create` (with a
  `TenantDirectory` port), `cache:clear` (the `Cache` port gains `flush`), `queue:work`, `queue:failed` and
  `queue:retry`; `@stackra/access-log` stores command audit entries (`STACKRA_COMMAND_AUDIT_SCOPE`).

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.

## 0.2.0

### Patch Changes

- 36701cb: `stackra/no-tenant-vocabulary` exempts a product's tenancy service (`services/tenancy/`), which implements tenancy as `@stackra/tenancy` does.

## 0.1.0

### Minor Changes

- 2787c1e: New package with the Stackra house lint rules as one oxlint plugin, `stackra`. It checks that a class extends the
  base its file suffix names, one declaration per file, blank lines between class members, one option per line in
  decorators and kind factories, no empty, kind-named, retired or parameter decorators, no empty module files, no
  `enum` or `#private`, hook file names, class member order, reasons on disable comments and the shape of TSDoc
  blocks. Three rules autofix.
- e344058: Add the rules `file-contract` (the `Stackra file contract:` docblock on every file), `no-tenant-vocabulary` (no
  `tenant` in identifiers outside `@stackra/tenancy`) and `no-raw-key-literal` (no string literals in icon, column-key,
  route-key and permission positions) to the `stackra` oxlint plugin.

### Patch Changes

- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- b5187cf: Turn on every `stackra/*` house rule at error in the oxlint base preset, loading `@stackra/coding-standard` from its
  source file (ADR 0421), and add kebab-case file names, the retired `@Injectable`/`@Inject`/`define*` import ban,
  cross-service bans and the package entry direction (contracts, core, node/react/native, testing) to the presets.
  `consistent-type-imports` is no longer turned off for packages and apps in `boundaries.jsonc`.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.

Written by Changesets on release; never edited by hand.
