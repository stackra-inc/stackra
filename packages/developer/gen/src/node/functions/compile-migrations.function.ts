/**
 * Stackra file contract:
 * Purpose: `compileMigrations`, the node half of the migration target: finds a service's own migrations
 *          (`src/modules/<key>/database/migrations/NNNN-<name>.migration.ts`), a package's own
 *          (`src/node/database/migrations/`, for its migration check, STA-1689) and those its declared packages ship
 *          (`src/node/database/migrations/`), compiles each with the member's own `@stackra/database`
 *          `compileMigration` (macros: the member's `database/macros/*.macro.ts` and every `Macro` a declared package
 *          exports from its `./node` entry, recognised by `isMacroClass` whichever peer copy of `@stackra/database` it
 *          extends, STA-2006; a compile error from a macro no one supplied names those collected, `macroHint`), orders them across members (`orderMigrations`, `Migration({ after })`
 *          resolved there; `needs`: a module's dependencies and the owners of the macros a migration calls, recorded while
 *          it compiles) and returns the `.stackra/migrations` files (`emitMigrations`), plus, for a service with own
 *          macros, `.stackra/gen/blueprint.ts` (`emitBlueprintMacros`), for a package the committed SQL of its own
 *          migrations (`emitPackageMigrations`, `src/node/database/compiled-migrations`, STA-2788), and the
 *          migration lock: each ordered migration's id and SHA-256 (`migrationSha256`), which `generate` writes to the
 *          `migrations` section of `stackra.manifest.json`. A migration the committed lock names is frozen (STA-2160): it compiles with
 *          `frozen`, so an authoring rule a later `@stackra/database` added comes back as a `migration_rule_frozen`
 *          warning instead of a refusal; it must still hash as locked (`checkMigrationLock`), and the locked ones keep
 *          their place at the head of the order (`orderMigrations`). Every other migration meets every rule.
 *          It also returns the ADR 0159 class of every migration (`classifyMigrations`, STA-2866): a banned statement
 *          is refused (`migration_banned`) unless its migration is released, in `RELEASED_BANNED_MIGRATIONS` or named
 *          by the committed lock, since a database may already have applied it.
 *          A module's adopted history (`readAdoptedMigrations`, STA-2936: the applied raw-SQL files of
 *          `src/modules/<key>/database/applied/`) heads the stream before every compiled migration, byte for byte and
 *          never compiled, so the compiled ones number after its highest version; it is locked like the rest, and its
 *          statements are released (a database already ran them). It returns the paths of those files (`adopted`), which
 *          `generate` copies to Encore unchanged.
 *          A 0.33 app's first 0.34 run (STA-2877): 0.33 wrote no lock, so a migration it already applied that holds a
 *          statement 0.34 bans, or that breaks an authoring rule 0.34 added, would be refused before any lock could
 *          name it. With `adoptExisting` (`stackra gen --adopt-existing-migrations`) and no committed lock, every own
 *          migration on disk is taken as applied, once: it compiles `frozen` and its statements are released, the
 *          lock this run returns names all of them, and the entries that needed it (a banned statement outside
 *          `RELEASED_BANNED_MIGRATIONS`, or a `migration_rule_frozen` warning) carry `grandfathered: true`, each
 *          reported as a `migration_banned_adopted` or `migration_rule_frozen` warning. Once a lock exists the option
 *          releases nothing, so a migration added after the lock meets every check, and a grandfathered one that is
 *          edited is refused by its SHA-256 (`migration_locked_changed`) like any locked one. A declared package's
 *          migrations are never adopted: core freezes its own in `RELEASED_BANNED_MIGRATIONS`. A migration a 0.33
 *          database applied shipped in a commit, so an own migration git holds as uncommitted (untracked, or changed
 *          since `HEAD`: `uncommittedFiles`) is never adopted: the run is refused (`migration_adopt_uncommitted`)
 *          rather than lock a migration written for 0.34 past its checks. Gen cannot see a database, so a committed
 *          migration no environment applied is still adopted; the `migration_banned_adopted` warning says to commit
 *          the lock only when a database did. Without the option and with no lock, a `migration_banned` of a
 *          committed own migration, and a `migration_compile_failed` that a frozen compile would pass, name the
 *          option in their fix.
 *          A declared package installed from a registry (its real path under `node_modules`) that ships its
 *          compiled SQL must compile here to exactly that SQL, or the member is refused (`migration_package_drift`):
 *          what a host applies is the SQL the package committed and linted; a workspace package is checked by its
 *          own `stackra gen --check` (STA-2788).
 * Boundary: imports the migration and macro files (Node 24 strips their types; `loadSourceModule` strips those of a
 *           package installed from the registry into `.stackra/cache`) and the member's `@stackra/database`, resolved
 *           from the member root so the migration classes and the compiler share one kind registry. Writes nothing
 *           else; `generate` writes or checks the files. A migration that does not load or compile is refused
 *           (`migration_load_failed`, `migration_compile_failed`); so is a member with migrations and no
 *           `@stackra/database` (`migration_database_missing`), and an own `AppendOnly` model whose table no migration
 *           revokes `UPDATE` on (`append_only_not_revoked`, `checkAppendOnly`), and an own module with migrations whose
 *           key a declared package's migrations need through its package.json dependencies, since that need would
 *           resolve to the own module (`module_key_collision`, STA-2161; a shared key alone stays allowed, the hosting
 *           rule of owner decisions 2026-10-26 round 3). No migration anywhere: no files and no import. Asks git
 *           which own migrations are uncommitted only for a service with no lock, when it adopts or words a refusal;
 *           when git cannot say, nothing is held back.
 * Runtime: node
 * Governing contract: ADR 0159 (decisions 1 to 3, as amended 2026-10-23 and 2026-10-24); ADR 0294 (decision 20: a
 *                     Postgres schema per module); ADR 0220 and data-layer gap db5 (the append-only revoke, stackra-256);
 *                     STA-2160 (frozen migrations: locked in the manifest); ADR 0159 amendment of 2026-11-30 and
 *                     STA-2936 (an adopted history); STA-2877 (a 0.33 app adopts its applied migrations once).
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

import { pascalCase } from "@stackra/support";

import { isMacroClass } from "#core/functions/is-macro-class.function";
import { macroHint } from "#core/functions/macro-hint.function";
import { checkAppendOnly } from "#core/functions/check-append-only.function";
import { classifyMigrations } from "#core/functions/classify-migrations.function";
import { checkMigrationLock } from "#core/functions/check-migration-lock.function";
import { RELEASED_BANNED_MIGRATIONS } from "#core/constants/released-banned-migrations.constant";
import { emitMigrations } from "#core/functions/emit-migrations.function";
import { emitPackageMigrations } from "#core/functions/emit-package-migrations.function";
import { migrationStepFiles } from "#core/functions/migration-step-files.function";
import { PACKAGE_MIGRATIONS_DIR } from "#core/constants/package-migrations-dir.constant";
import { folderKey } from "#core/functions/folder-key.function";
import { isModuleFolder } from "#core/functions/is-module-folder.function";
import { emitBlueprintMacros } from "#core/functions/emit-blueprint-macros.function";
import { migrationId } from "#core/functions/migration-id.function";
import { moduleDependsOn } from "#core/functions/module-depends-on.function";
import { orderMigrations } from "#core/functions/order-migrations.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { LockedMigration } from "#core/types/locked-migration.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { MigrationSafety } from "#core/types/migration-safety.type";
import type { MigrationUnit } from "#core/types/migration-unit.type";
import type { OwnMacro } from "#core/types/own-macro.type";
import { dependencyPath } from "#node/functions/dependency-path.function";
import { loadSourceModule } from "#node/functions/load-source-module.function";
import { migrationSha256 } from "#node/functions/migration-sha256.function";
import { readAdoptedMigrations } from "#node/functions/read-adopted-migrations.function";
import { uncommittedFiles } from "#node/functions/uncommitted-files.function";

/** The part of `@stackra/database` the target calls. */
interface DatabaseEntry {
  readonly compileMigration: (
    type: unknown,
    options: {
      readonly schema: string;
      readonly createsSchema?: boolean;
      readonly macros?: readonly unknown[];
      readonly frozen?: boolean;
    },
  ) => {
    readonly after: readonly string[];
    readonly steps: MigrationUnit["steps"];
    readonly warnings?: readonly string[];
  };
}

/** What `compileMigrations` returns. */
interface CompiledMigrations {
  readonly files: readonly GeneratedFile[];
  readonly errors: readonly GenError[];
  /** The `migration_rule_frozen` warnings of the locked migrations. */
  readonly warnings?: readonly GenError[];
  /** The migration lock of this run, in apply order; absent when nothing compiled or the run is refused. */
  readonly lock?: readonly LockedMigration[];
  /** The ADR 0159 class of every migration (STA-2866); absent when the run is refused. */
  readonly safety?: MigrationSafety;
  /** The paths of the adopted history's files in `files`, which are written as they are (STA-2936). */
  readonly adopted?: readonly string[];
}

/**
 * What a 0.33 app runs once to lock the migrations it already applied (STA-2877): put at the head of the fix of a
 * refusal of a committed own migration that the adoption would clear, while the member has no lock. Internal text,
 * not a contract.
 */
const ADOPT_HINT =
  "if this migration already shipped under Stackra 0.33 and a database applied it, run `stackra gen --adopt-existing-migrations` once (it works only while stackra.manifest.json has no `migrations` section) and commit stackra.manifest.json; if no environment has applied it, ";

/** The specifiers a migration may import: the frozen-snapshot rule of ADR 0159 (0305 note). */
const ALLOWED_IMPORTS: ReadonlySet<string> = new Set(["@stackra/database", "#stackra/migrations"]);

/** A macro class and the module that owns it. */
interface OwnedMacro {
  readonly macro: unknown;
  readonly owner: string;
}

/** A migration file found on disk. */
interface FoundMigration {
  readonly id: string;
  readonly module: string;
  readonly owner: MigrationUnit["owner"];
  readonly path: string;
  readonly file: string;
  /** The declared package that ships it (`owner: "package"`). */
  readonly pkg?: string;
}

/** One whole-file refusal. */
const refusal = (
  code: string,
  file: string,
  subject: string,
  message: string,
  fix: string,
): GenError => ({
  code,
  file,
  line: 0,
  column: 0,
  subject,
  message,
  fix,
});

/** The files of `directory` matching `suffix`, sorted, or none when it does not exist. */
function filesOf(directory: string, suffix: string): string[] {
  if (!existsSync(directory)) return [];
  const names = readdirSync(directory).filter((name) => name.endsWith(suffix));
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return names.sort();
}

/** The module folders of a service, each with its key. */
const modulesOf = (root: string): { readonly key: string; readonly dir: string }[] =>
  filesOf(join(root, "src/modules"), "")
    .filter((folder) => isModuleFolder(folder))
    .map((folder) => ({
      key: folderKey(folder),
      dir: join(root, "src/modules", folder),
    }));

/** The import specifiers of a source file: imports, re-exports and `import()`, type-only ones included. */
function importsOf(path: string): string[] {
  const ts = createRequire(import.meta.url)("typescript6") as {
    preProcessFile: (
      text: string,
      readImports: boolean,
      detectJavaScript: boolean,
    ) => { importedFiles: readonly { fileName: string }[] };
  };
  return ts
    .preProcessFile(readFileSync(path, "utf8"), true, true)
    .importedFiles.map((imported) => imported.fileName);
}

/** The module key a host gives a package (`@stackra/ai` is `ai`). */
const packageModuleKey = (name: string): string => folderKey(name.slice(name.lastIndexOf("/") + 1));

/** Imports a file by its real path, so a workspace package linked under node_modules loads from its folder. */
const load = async (path: string): Promise<Record<string, unknown>> =>
  (await import(pathToFileURL(realpathSync(path)).href)) as Record<string, unknown>;

/**
 * Compiles and orders the migrations of the service at `root`.
 *
 * @param root - the member root.
 * @param ir - its discovered IR (`packages`: the declared dependencies).
 * @param options - `locked`: the committed migration lock (`migrationLockOf`), in apply order; none on a first run.
 *                  `adoptExisting`: `stackra gen --adopt-existing-migrations`; with no lock, a service's own
 *                  migrations on disk are taken as applied and locked as they compile now (STA-2877), refused when
 *                  git holds one as uncommitted; with a lock it changes nothing.
 * @example
 * const { files, errors, lock } = await compileMigrations("services/billing", ir, { locked });
 * files[0]?.path; // ".stackra/migrations/0001_search_0001_create_text_functions.up.sql"
 * // A 0.33 app's first 0.34 run, once: its applied backfill is locked, marked grandfathered, and warned about.
 * await compileMigrations("services/billing", ir, { adoptExisting: true });
 */
export async function compileMigrations(
  root: string,
  ir: MemberIR,
  options: { readonly locked?: readonly LockedMigration[]; readonly adoptExisting?: boolean } = {},
): Promise<CompiledMigrations> {
  const locked = options.locked ?? [];
  const lockedIds = new Set(locked.map((entry) => entry.id));
  // No lock yet: a service's own migrations are the history a 0.33 app may already have applied (STA-2877).
  const unlockedService = locked.length === 0 && ir.layout === "service";
  // The applied history a module adopts heads the stream as it is (STA-2936).
  const adopted = readAdoptedMigrations(root, ir);
  if (adopted.errors.length > 0) return { files: [], errors: adopted.errors };
  const adoptedIds = new Set(adopted.units.map((unit) => unit.id));
  const found: FoundMigration[] = [];
  const macroFiles: { readonly path: string; readonly owner: string }[] = [];
  const ownMacros: OwnMacro[] = [];
  // The modules each declared package's own `package.json` dependencies name, to order its migrations after theirs.
  const packageNeeds = new Map<string, string[]>();
  // Each package whose `./node` macros the compiler needs, with the folder it resolves from.
  const macroPackages: { readonly name: string; readonly base: string }[] = [];
  // The member's own modules that own a migration, by key, with their folder (`module_key_collision`, STA-2161).
  const ownModules = new Map<string, string>();
  // A key a declared package's migrations need that is also an own module's: the dependency and who needs it.
  const collisions = new Map<string, { readonly dependency: string; readonly needers: string[] }>();
  for (const module of modulesOf(root)) {
    const dir = join(module.dir, "database/migrations");
    for (const name of filesOf(dir, ".migration.ts")) {
      const id = migrationId(module.key, name);
      // A misnamed file is check-conventions' `migration_numbering` refusal.
      if (id !== undefined) {
        found.push({
          id,
          module: module.key,
          owner: "member",
          path: join(dir, name),
          file: relative(root, join(dir, name)),
        });
        ownModules.set(module.key, relative(root, module.dir));
      }
    }
    const macros = join(module.dir, "database/macros");
    for (const name of filesOf(macros, ".macro.ts")) {
      macroFiles.push({ path: join(macros, name), owner: module.key });
      // A macro is `<name>.macro.ts` exporting `<Name>Macro` (ADR 0305).
      const stem = name.slice(0, -".macro.ts".length);
      ownMacros.push({
        name: `${pascalCase(stem)}Macro`,
        from: `#modules/${basename(module.dir)}/database/macros/${stem}.macro`,
      });
    }
  }
  // A package's own migrations, keyed as a host keys them (`@stackra/ai` is `ai`), for its migration check (STA-1689).
  if (ir.layout === "package") {
    const module = packageModuleKey(ir.package);
    const dir = join(root, "src/node/database/migrations");
    for (const name of filesOf(dir, ".migration.ts")) {
      const id = migrationId(module, name);
      if (id !== undefined)
        found.push({
          id,
          module,
          owner: "member",
          path: join(dir, name),
          file: relative(root, join(dir, name)),
        });
    }
    // Its own macros through its built `./node` entry, as a host loads them: from source their extensionless
    // `#node/types/*` imports do not resolve (STA-1689).
    if (existsSync(join(root, "src/node/database/macros")))
      macroPackages.push({ name: ir.package, base: root });
  }
  for (const name of ir.packages ?? []) {
    const module = packageModuleKey(name);
    const dir = dependencyPath(root, name, "src/node/database/migrations");
    for (const file of dir === undefined ? [] : filesOf(dir, ".migration.ts")) {
      const id = migrationId(module, file);
      if (id !== undefined)
        found.push({
          id,
          module,
          owner: "package",
          path: join(dir as string, file),
          file: `${name}/src/node/database/migrations/${file}`,
          pkg: name,
        });
    }
    if (
      !macroPackages.some((known) => known.name === name) &&
      dependencyPath(root, name, "src/node/database/macros") !== undefined
    )
      macroPackages.push({ name, base: root });
    // A package's migrations use the macros of the packages it declares (ai's `t.belongsToTenant()` is tenancy's),
    // which the member may not declare itself: resolved from that package's folder (STA-1689).
    const json = dir === undefined ? undefined : dependencyPath(root, name, "package.json");
    if (json === undefined) continue;
    const base = dirname(realpathSync(json));
    const declared = JSON.parse(readFileSync(json, "utf8")) as {
      readonly dependencies?: Readonly<Record<string, string>>;
    };
    packageNeeds.set(
      module,
      Object.keys(declared.dependencies ?? {}).map((dependency) => packageModuleKey(dependency)),
    );
    // Such a need would resolve to the member's own module of the same key, not to the package (STA-2161).
    for (const dependency of Object.keys(declared.dependencies ?? {})) {
      const key = packageModuleKey(dependency);
      if (!ownModules.has(key)) continue;
      const collision = collisions.get(key) ?? { dependency, needers: [] };
      collision.needers.push(name);
      collisions.set(key, collision);
    }
    for (const dependency of Object.keys(declared.dependencies ?? {}))
      if (
        !macroPackages.some((known) => known.name === dependency) &&
        dependencyPath(base, dependency, "src/node/database/macros") !== undefined
      )
        macroPackages.push({ name: dependency, base });
  }
  // Refused before anything compiles, so no `migration_cycle` follows from the misresolved need.
  if (collisions.size > 0)
    return {
      files: [],
      errors: [...collisions].map(([key, { dependency, needers }]) =>
        refusal(
          "module_key_collision",
          "package.json",
          key,
          `${needers.map((needer) => `\`${needer}\``).join(", ")} (hosted) ${needers.length > 1 ? "need" : "needs"} \`${dependency}\`'s module \`${key}\`, but the member's own module \`${key}\` (${ownModules.get(key) ?? ""}) has the same key, so the need resolves to it`,
          "rename the member module (its folder under src/modules and its key), so it no longer equals a package's module key",
        ),
      ),
    };
  // The own migrations this run adopts as applied: all of them, once, only while no lock exists (STA-2877).
  const adoptingIds = new Set(
    options.adoptExisting === true && unlockedService
      ? found.filter((migration) => migration.owner === "member").map((migration) => migration.id)
      : [],
  );
  // The adopted ones that needed it (a banned statement or a newer rule), marked `grandfathered` in the lock.
  const grandfathered = new Set(
    locked.filter((entry) => entry.grandfathered === true).map((entry) => entry.id),
  );
  // The own migrations git holds as uncommitted (new, or edited since HEAD), asked once and only while no lock
  // exists: none of them can be what a 0.33 database applied, so none is adopted or pointed at the adoption. Empty
  // when git cannot say (no git, no checkout, no commit yet): then nothing is held back (STA-2877).
  const ownFiles = found
    .filter((migration) => migration.owner === "member")
    .map((migration) => migration.file);
  let uncommittedOwn: ReadonlySet<string> | undefined;
  const uncommitted = (): ReadonlySet<string> => {
    uncommittedOwn ??= new Set(unlockedService ? (uncommittedFiles(root, ownFiles) ?? []) : []);
    return uncommittedOwn;
  };
  // A migration written for 0.34 never reaches the lock grandfathered: the whole adoption is refused, so the
  // committed history is adopted first and the new migration then meets every check.
  if (adoptingIds.size > 0 && uncommitted().size > 0)
    return {
      files: [],
      errors: found
        .filter((migration) => adoptingIds.has(migration.id) && uncommitted().has(migration.file))
        .map((migration) =>
          refusal(
            "migration_adopt_uncommitted",
            migration.file,
            migration.id,
            `${migration.id} is not committed (git holds it as new, or changed since HEAD), so no database can have applied it as Stackra 0.33 shipped it; --adopt-existing-migrations adopts only the migrations a 0.33 release committed`,
            "restore it to its committed version, or move it aside when it is new, run `stackra gen --adopt-existing-migrations` again and commit stackra.manifest.json; then bring the new migration back: it meets every 0.34 check (ADR 0159), and an applied migration is changed only in a new one",
          ),
        ),
    };
  const blueprint = ir.layout === "service" ? emitBlueprintMacros(ownMacros) : [];
  // No migration left: a lock that still names one is refused, since a database may have applied it. Otherwise an
  // empty classification, so runway can tell "nothing to ship" from "gen has not run" (STA-2866).
  if (found.length === 0 && adopted.units.length === 0) {
    const missing = checkMigrationLock(locked, []);
    return missing.length > 0
      ? { files: [], errors: missing }
      : {
          files: blueprint,
          errors: [],
          safety: { schema: "stackra.migration-safety/v1", migrations: [] },
        };
  }

  const require = createRequire(join(root, "package.json"));
  let database: DatabaseEntry;
  try {
    database = (await load(require.resolve("@stackra/database"))) as unknown as DatabaseEntry;
  } catch {
    return {
      files: [],
      errors: [
        refusal(
          "migration_database_missing",
          "package.json",
          "@stackra/database",
          `${ir.member} has migrations but does not resolve @stackra/database, which compiles them`,
          "add @stackra/database to package.json dependencies",
        ),
      ],
    };
  }
  const errors: GenError[] = [];
  const owned: OwnedMacro[] = [];
  for (const { path, owner } of macroFiles) {
    try {
      for (const macro of Object.values(await load(path)).filter(isMacroClass))
        owned.push({ macro, owner });
    } catch (error) {
      errors.push(
        refusal(
          "migration_load_failed",
          relative(root, path),
          path,
          `${relative(root, path)} does not load: ${String(error)}`,
          "fix the macro file so it imports only @stackra/database and its own types",
        ),
      );
    }
  }
  for (const { name, base } of macroPackages) {
    try {
      const resolve = createRequire(join(base, "package.json")).resolve;
      for (const macro of Object.values(await load(resolve(`${name}/node`))).filter(isMacroClass))
        owned.push({ macro, owner: packageModuleKey(name) });
    } catch (error) {
      errors.push(
        refusal(
          "migration_load_failed",
          "package.json",
          name,
          `${name}/node does not load, so its macros are missing: ${String(error)}`,
          `build ${name} (its ./node entry), or remove it from dependencies`,
        ),
      );
    }
  }

  // Each macro as a same-named subclass that records its owner when a migration calls it (the macro edge).
  const called = new Set<string>();
  const macros = owned.map(({ macro, owner }) => {
    // oxlint-disable-next-line typescript/method-signature-style -- Recording overrides apply as a method, which TS2425 refuses against a property signature
    const Base = macro as new () => { apply(...args: never[]): unknown };
    const Recording = class extends Base {
      override apply(...args: never[]): unknown {
        called.add(owner);
        return super.apply(...args);
      }
    };
    Object.defineProperty(Recording, "name", { value: (macro as { name: string }).name });
    return Recording;
  });
  const units: MigrationUnit[] = [];
  const warnings: GenError[] = [];
  // The units of each declared package, by package name, for the shipped-SQL check (STA-2788).
  const shipped = new Map<string, MigrationUnit[]>();
  for (const migration of found) {
    // A migration is a frozen snapshot: refused before it is loaded when it imports more than the two specifiers.
    const forbidden = importsOf(migration.path).filter(
      (specifier) => !ALLOWED_IMPORTS.has(specifier),
    );
    if (forbidden.length > 0) {
      for (const specifier of forbidden)
        errors.push(
          refusal(
            "migration_import_forbidden",
            migration.file,
            specifier,
            `${migration.file} imports ${specifier}; a migration imports only @stackra/database and #stackra/migrations`,
            "remove the import and write the table and column names as literals (ADR 0159: a migration is a frozen snapshot)",
          ),
        );
      continue;
    }
    let exported: Record<string, unknown>;
    try {
      // A package installed from the registry ships its migrations as source under node_modules, where Node refuses
      // to strip types; loadSourceModule strips them into .stackra/cache first.
      exported = await loadSourceModule(root, migration.path);
    } catch (error) {
      errors.push(
        refusal(
          "migration_load_failed",
          migration.file,
          migration.id,
          `${migration.file} does not load: ${String(error)}`,
          "a migration imports only @stackra/database and #stackra/migrations (ADR 0159); remove any other import",
        ),
      );
      continue;
    }
    const classes = Object.values(exported).filter((value) => typeof value === "function");
    if (classes.length !== 1) {
      errors.push(
        refusal(
          "migration_compile_failed",
          migration.file,
          migration.id,
          `${migration.file} exports ${classes.length} classes; a migration file exports exactly one`,
          "export the one Migration class and nothing else",
        ),
      );
      continue;
    }
    called.clear();
    // A locked migration may be applied somewhere: a rule added after its lock only warns (STA-2160); so may one
    // this run adopts, which the lock it writes will name (STA-2877).
    const adopting = adoptingIds.has(migration.id);
    const frozen = lockedIds.has(migration.id) || adopting;
    try {
      const compiled = database.compileMigration(classes[0], {
        schema: migration.module,
        createsSchema: migration.id.slice(migration.module.length + 1).startsWith("0001_"),
        macros,
        ...(frozen ? { frozen } : {}),
      });
      for (const rule of frozen ? (compiled.warnings ?? []) : []) {
        // An adopted one reached the lock past this rule: its entry is marked for the reviewer (STA-2877).
        if (adopting) grandfathered.add(migration.id);
        warnings.push({
          ...refusal(
            "migration_rule_frozen",
            migration.file,
            migration.id,
            adopting
              ? `${migration.id} is adopted as applied (--adopt-existing-migrations), so it compiles as it is and is locked grandfathered although it breaks a rule added since: ${rule}`
              : `${migration.id} is locked, so it compiles as it was locked although it breaks a rule added since: ${rule}`,
            adopting
              ? "commit stackra.manifest.json: the lock now freezes the migration as it is (ADR 0159); when the schema should meet the rule, change it in a new migration"
              : "leave the locked migration as it is (ADR 0159: it is frozen); when the schema should meet the rule, change it in a new migration",
          ),
          severity: "warning",
        });
      }
      const unit: MigrationUnit = {
        id: migration.id,
        owner: migration.owner,
        file: migration.file,
        after: compiled.after,
        needs: [
          ...new Set([
            ...called,
            ...(migration.owner === "package"
              ? (packageNeeds.get(migration.module) ?? [])
              : moduleDependsOn(ir, migration.module)),
          ]),
        ].filter((need) => need !== migration.module),
        steps: compiled.steps,
        sha256: migrationSha256(compiled),
      };
      units.push(unit);
      if (migration.pkg !== undefined)
        shipped.set(migration.pkg, [...(shipped.get(migration.pkg) ?? []), unit]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // With no lock, an own migration that compiles frozen breaks only an authoring rule a newer
      // `@stackra/database` added: a 0.33 app adopts it instead of editing an applied migration (STA-2877).
      let adoptable = false;
      if (
        !frozen &&
        unlockedService &&
        migration.owner === "member" &&
        !uncommitted().has(migration.file)
      ) {
        try {
          database.compileMigration(classes[0], {
            schema: migration.module,
            createsSchema: migration.id.slice(migration.module.length + 1).startsWith("0001_"),
            macros,
            frozen: true,
          });
          adoptable = true;
        } catch {
          // A safety rule, or a real mistake: the plain fix stands.
        }
      }
      errors.push(
        refusal(
          "migration_compile_failed",
          migration.file,
          migration.id,
          `${migration.id} does not compile: ${message}${macroHint(message, macros)}`,
          `${adoptable ? ADOPT_HINT : ""}fix the migration as the message says; an applied migration is frozen, so fix it in a new one`,
        ),
      );
    }
  }
  errors.push(...checkAppendOnly(ir, units));
  // A migration on disk that did not compile is refused above; its lock entry is not also reported missing.
  const compiled = new Set(units.map((unit) => unit.id));
  const failed = new Set(found.map((migration) => migration.id).filter((id) => !compiled.has(id)));
  errors.push(
    ...checkMigrationLock(
      locked.filter((entry) => !failed.has(entry.id)),
      [...adopted.units, ...units],
    ),
  );
  for (const [name, own] of shipped) errors.push(...shippedDrift(root, name, own));
  if (errors.length > 0) return { files: [], errors, warnings };
  // An `after` id of the adopted history is met by its place at the head of the stream.
  const { ordered: compiledOrder, errors: orderErrors } = orderMigrations(
    units.map((unit) =>
      unit.after.some((id) => adoptedIds.has(id))
        ? { ...unit, after: unit.after.filter((id) => !adoptedIds.has(id)) }
        : unit,
    ),
    locked.map((entry) => entry.id).filter((id) => !adoptedIds.has(id)),
  );
  if (orderErrors.length > 0) return { files: [], errors: orderErrors, warnings };
  const ordered = [...adopted.units, ...compiledOrder];
  // Each statement's ADR 0159 class; a banned one is refused unless its migration is released: frozen in
  // `RELEASED_BANNED_MIGRATIONS`, named by the committed lock (STA-2866), or adopted as applied this run (STA-2877).
  const { safety, errors: safetyErrors } = classifyMigrations(
    ordered,
    new Set([...RELEASED_BANNED_MIGRATIONS, ...lockedIds, ...adoptedIds, ...adoptingIds]),
  );
  if (safetyErrors.length > 0) {
    // With no lock, the banned statement may be one a 0.33 app already applied: its fix names the adoption first,
    // unless git holds the migration as uncommitted, which no 0.33 database can have applied.
    return {
      files: [],
      errors: safetyErrors.map((error) =>
        unlockedService && ownFiles.includes(error.file) && !uncommitted().has(error.file)
          ? { ...error, fix: `${ADOPT_HINT}${error.fix}` }
          : error,
      ),
      warnings,
    };
  }
  // An adopted migration that holds a banned statement core does not already freeze is locked grandfathered, and
  // said so, since it never met the ban (STA-2877).
  for (const row of safety.migrations)
    if (
      row.class === "banned" &&
      adoptingIds.has(row.id) &&
      !RELEASED_BANNED_MIGRATIONS.has(row.id)
    ) {
      grandfathered.add(row.id);
      // The first banned finding names what the statement does (a data write, an index without CONCURRENTLY, …).
      const banned = row.findings.find((finding) => finding.class === "banned");
      warnings.push({
        ...refusal(
          "migration_banned_adopted",
          row.file,
          row.id,
          `${row.id} ${banned?.reason ?? "holds a statement ADR 0159 bans"}${banned === undefined ? "" : `: ${banned.sql}`}; --adopt-existing-migrations takes it as already applied, so it is locked grandfathered and stays classed banned`,
          "commit stackra.manifest.json only when a database already applied this migration under Stackra 0.33: from then on the lock freezes it by its SHA-256, and every migration added after it meets the ban. When no environment has applied it, do not commit the lock: restore stackra.manifest.json (`git checkout stackra.manifest.json`), rewrite the migration as ADR 0159 decision 3 asks (a backfill is a queue job, an index on an existing table is built with concurrently() in its own step, a lock or rewrite is replaced by expand and contract) and run `stackra gen`",
        ),
        severity: "warning",
      });
    }
  const files = emitMigrations(ordered);
  // A package commits the SQL of its own migrations, which a host compiles to the same bytes (STA-2788).
  const committed =
    ir.layout === "package"
      ? emitPackageMigrations(
          units.filter((unit) => unit.owner === "member"),
          ir.package,
        )
      : [];
  return {
    files: [...files, ...committed, ...blueprint],
    errors: [],
    warnings,
    // A grandfathered entry keeps its mark in every later lock (STA-2877).
    lock: ordered.map((unit) => ({
      id: unit.id,
      sha256: unit.sha256 ?? "",
      ...(grandfathered.has(unit.id) ? { grandfathered: true as const } : {}),
    })),
    safety,
    ...(adopted.units.length > 0
      ? {
          adopted: files
            .filter((file) =>
              adopted.units.some((unit) =>
                [`${unit.adopted?.name}.up.sql`, `${unit.adopted?.name}.down.sql`].some((name) =>
                  file.path.endsWith(`/${name}`),
                ),
              ),
            )
            .map((file) => file.path),
        }
      : {}),
  };
}

/**
 * The refusal of a declared package installed from a registry whose shipped compiled SQL
 * (`src/node/database/compiled-migrations`) is not exactly what its migrations compiled to here: a file that differs, is
 * missing or is extra. None for a workspace package (its own `stackra gen --check` holds it to its sources) or for a
 * package that ships no such folder.
 */
function shippedDrift(root: string, name: string, units: readonly MigrationUnit[]): GenError[] {
  const dir = dependencyPath(root, name, PACKAGE_MIGRATIONS_DIR);
  if (dir === undefined || !realpathSync(dir).split(/[\\/]/).includes("node_modules")) return [];
  const expected = new Map(
    units.flatMap((unit) =>
      migrationStepFiles(unit).flatMap((step): [string, string][] => [
        [`${step.name}.up.sql`, step.up],
        ...(step.down === undefined
          ? []
          : [[`${step.name}.down.sql`, step.down] as [string, string]]),
      ]),
    ),
  );
  const actual = new Map(
    filesOf(dir, ".sql").map((file) => [file, readFileSync(join(dir, file), "utf8")] as const),
  );
  const differ = [...new Set([...expected.keys(), ...actual.keys()])]
    .filter((file) => expected.get(file) !== actual.get(file))
    .toSorted();
  return differ.length === 0
    ? []
    : [
        refusal(
          "migration_package_drift",
          `${name}/${PACKAGE_MIGRATIONS_DIR}`,
          name,
          `${name}'s migrations compile here to SQL other than the SQL it ships and its repository linted (${differ.slice(0, 5).join(", ")}${differ.length > 5 ? ", …" : ""})`,
          `install a ${name} whose committed compiled migrations match its sources (its \`stackra gen --check\` passes), and the same version of the packages whose macros its migrations call`,
        ),
      ];
}
