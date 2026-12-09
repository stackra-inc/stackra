/**
 * Stackra file contract:
 * Purpose: `generate`, one gen-core run over a member: discovery, the pure `generateMember`, then either writing the
 *          files (creating folders) or, with `check`, comparing them with what is on disk, which is
 *          `stackra gen --check` (a stale or missing file, the committed `stackra.manifest.json` included, or a changed
 *          identity without `@Renamed`, fails it; for a package so does a package.json `files` that leaves the manifest
 *          out, `manifest_unshipped`, since a host reads it under node_modules, STA-1308). With
 *          `pass: "manifests"` it writes the manifest alone (`stackra gen --manifests`, the first pass of a workspace
 *          run); otherwise a refused run that consumes another service writes its client files first and runs again,
 *          since a shape typed with a client's enum only resolves once that client is on disk, and when it is still
 *          refused writes its manifest if only consumed workspace services stand in the way.
 * Boundary: writes only under the member root; a check writes nothing. A refused run writes nothing but the client
 *           files (when the clients target itself is clean) and the manifest (when the manifest pass is clean). The
 *           committed `stackra.manifest.json` is read first, so its identities stay locked. An authored root
 *           `vitest.config.ts` (no generated notice) is never overwritten: one that imports `./.stackra/vitest.config`
 *           is kept and the shim skipped (for Vitest, `loadGeneratedConfig` from `@stackra/vitest-config/generated`,
 *           which loads before gen has run, STA-2939); any other is refused as `shim_authored` (STA-1296, STA-1297), and the root
 *           `tsdown.config.ts` the same way when gen writes a tsdown config (STA-1306). A root `*.extend.ts` hatch
 *           outside the closed set (vite, expo, metro, desktop, pwa) or without
 *           a `Reason:` header is refused as `tool_reason_missing` (STA-1306); whether a hatch changes an owned key is
 *           not checked, since gen does not apply hatches yet. A docs app (`src/config/docs.config.ts`) and, since
 *           ADR 0514 amendment of 2026-11-09, a docs member (`"stackra": { "kind": "docs" }`, the second input) take
 *           the docs-site run instead (`generateDocsSite`, STA-1316): it has no module graph, writes only
 *           `.stackra/site/`, and its manifest pass writes nothing. A service's full run also produces its engine
 *           tree (`isEngineOutput`: `encore.app` with an empty id, `stackra-encore/<member>/` with the engine's copy of
 *           the compiled migrations, the wiring suite and its config; a root runway that still carries the engine
 *           block removed in 0.34.0 is `runway_engine_block_removed`, V13), and any run refuses an `encore.app` at the
 *           repository root (`service_app_stray`, STA-1322). The engine tree is never written into the member and
 *           never compared by `--check` (ADR 0091, amendment of 2026-12-09): with `engine` it is written into that
 *           engine root outside the source tree (`writeEngineTree`, links to the member beside it), and without it
 *           it is dropped. What an older Stackra left in the member (gen's files in `stackra-encore/`, its
 *           `encore.app`, the wiring suite and config under `.stackra/`) is deleted by a write run and refused by
 *           `--check` (`engine_output_in_member`), so a commit that still carries it fails the Quality Gate; a file
 *           there gen did not write is kept and named in the warning `generated_folder_authored_file`.
 *           A service inside an existing Encore app (an `encore.app` between it and the repository root, STA-2932) is
 *           that app's service: it gets no `encore.app` (a leftover one of gen's is deleted, any other is refused as
 *           `service_app_nested`), it writes the app's tsconfig.json `paths` block of every Stackra member's `#`
 *           imports, its `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` files are committed, so `--check`
 *           fails on a missing one as on a changed one, and a file left in `stackra-encore/` that this run did not
 *           produce is deleted (reported by `--check`) when its header says gen wrote it; any other file there is kept
 *           and named in the warning `generated_folder_authored_file` (plan item V2: gen deletes only what it wrote, so
 *           the runtime's `.encore/` identity folder is never touched); git ignoring one of them is the warning
 *           `runtime_output_ignored`.
 *           A service's full run also refuses a job queue its `runway.yaml` leaves out of an environment
 *           (`queue_unprovisioned`, STA-1727), and a package.json `"sideEffects": false` when it writes Encore files
 *           (`service_side_effects_dropped`, STA-2794): the runtime's bundler would drop their `import "./database"`;
 *           the code and text name no vendor (plan item A48).
 *           Each app's probe routes (`GET /healthz`, `GET /readyz`; `probeOwnership`) have one owner: a standalone
 *           service always owns its own; inside a host app, the first member, or the one the root runway's
 *           `probes.service` names. The owner's IR gets `probes: true`, so its Encore API file writes the two
 *           endpoints. A service's full run refuses a `probes.service` that names no single host-app member
 *           (`probe_service_unknown`, `probe_service_ambiguous`), and the owner's run refuses another route of its
 *           host app on a probe path (`probe_path_taken`, `probePathsInHost`; its own routes are `checkProbePaths`'),
 *           STA-3274.
 *           A service's full run also writes its compiled migrations to `.stackra/migrations` (`compileMigrations`,
 *           stackra-248), committed (STA-2788), and removes any `.sql` file there it did not produce, so `--check`
 *           reports a stale, missing or leftover one, as it does the manifest; their engine copies go to the engine
 *           tree (`stackra-encore/<member>/migrations`), derived from the committed stream, never committed. A package with migrations of its own also writes and commits their
 *           compiled SQL to `src/node/database/compiled-migrations` (`emitPackageMigrations`), checked the same way.
 *           It locks a service's migrations in the `migrations` section of `stackra.manifest.json` (each id and
 *           SHA-256, in apply order); a migration the committed lock names is frozen: changed, gone or out of place,
 *           it is refused, and a rule added since its lock only warns (STA-2160). A malformed lock is refused
 *           (`migration_lock_malformed`). A package's own migrations are checked but not locked: only a service's
 *           database applies them, so the lock of each service that hosts the package freezes them. Beside them it
 *           writes `.stackra/migration-safety.json`, the ADR 0159 class of each migration (`classifyMigrations`,
 *           STA-2866), for every service, with no rows when it has no migration, so a missing file always means gen
 *           has not run; and it refuses a banned statement outside a released migration (`migration_banned`).
 *           With `adoptExistingMigrations` (`stackra gen --adopt-existing-migrations`, STA-2877) a service whose
 *           committed manifest has no lock yet, a 0.33 app on its first 0.34 run, locks its own migrations as they
 *           are, once, as applied (`compileMigrations` `adoptExisting`; refused when git holds one as uncommitted,
 *           `migration_adopt_uncommitted`); with a lock the option changes nothing, so a later round of the same
 *           `stackra gen` and every later run treat new migrations as usual.
 *           A package or service with an `.int.test.ts` under `src/` also gets `.stackra/vitest.int.config.ts`, the
 *           unit config narrowed to the integration tier (`emitTierConfig`, STA-1819), one with a `.contract.test.ts`
 *           gets `.stackra/vitest.contract.config.ts`, narrowed to the contract tier (STA-2837), and one with a
 *           `.load.test.ts` gets `.stackra/vitest.load.config.ts`, narrowed to the load tier (`emitLoadTierConfig`,
 *           STA-317).
 *           A package with a `.e2e.page.tsx` under `src/` also gets `.stackra/e2e/` (a Vite app that renders the page)
 *           and `.stackra/playwright.e2e.config.ts` (`emitE2ePageFiles`, ADR 0022 amendment of 2026-11-09).
 *           A clean full run also returns its warnings (`client_event_unsubscribed`, `checkSubscriptions`, STA-1910;
 *           `queue_dlq_unsupported`, `checkQueueSettings`, STA-2050). A full run refuses a service on @stackra/outbox
 *           whose deployed environment publishes events through the in-process memory broker, and warns of it in dev
 *           (`outbox_broker_in_memory`, `checkEventBroker`, STA-3846).
 *           A member that declares a resource has each tree read through `loader` before the manifest is built
 *           (`readResourceTrees`); with no loader it is refused as `resource_loader_missing` (STA-1947).
 *           Every pass gets gen's own version (`generatorVersion`), so the `@stackra/app` floor never exceeds it
 *           (STA-1571).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 10 and 22: the committed manifest and `stackra gen --check`); ADR 0295
 *                     (decision 5: generated files are overwritten); ADR 0261; ADR 0260 (a cycle between services is
 *                     allowed at the manifest level); ADR 0091 (decision 2, and the amendment of 2026-11-30: a member of
 *                     an existing Encore app) and ADR 0029 (the Encore app file); ADR 0159
 *                     (the compiled migrations, and the 2026-10-23 note: the SHA-256 lock); ADR 0514 (amendment of
 *                     2026-11-09: the docs member); STA-2160 (frozen migrations); STA-2877 (a 0.33 app adopts its
 *                     applied migrations once); STA-2788 (the compiled migrations are committed); ADR 0091
 *                     (amendment of 2026-12-09: the engine tree outside the member) and STA-3916.
 */
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import type { StackraManifest } from "@stackra/contracts";

import { DOCS_CONFIG_FILE } from "#core/constants/docs-config-file.constant";
import { ENCORE_HOST_COMMITTED } from "#core/constants/encore-host-committed.constant";
import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { ENCORE_WIRING_CONFIG } from "#core/constants/encore-wiring-config.constant";
import { ENCORE_WIRING_TEST } from "#core/constants/encore-wiring-test.constant";
import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { MIGRATIONS_DIR } from "#core/constants/migrations-dir.constant";
import { PACKAGE_MIGRATIONS_DIR } from "#core/constants/package-migrations-dir.constant";
import { PACKAGE_ENTITIES_FILE } from "#core/constants/package-entities-file.constant";
import { ROOT_DTS_TSCONFIG } from "#core/constants/root-dts-tsconfig.constant";
import { emitE2ePageFiles } from "#core/functions/emit-e2e-page-files.function";
import { emitLoadTierConfig } from "#core/functions/emit-load-tier-config.function";
import { emitTierConfig } from "#core/functions/emit-tier-config.function";
import { emitWorkerSmokeTest } from "#core/functions/emit-worker-smoke-test.function";
import { emitMigrationsCheck } from "#core/functions/emit-migrations-check.function";
import { checkEventBroker } from "#core/functions/check-event-broker.function";
import { checkQueueSettings } from "#core/functions/check-queue-settings.function";
import { checkSubscriptions } from "#core/functions/check-subscriptions.function";
import { emitMigrationSafety } from "#core/functions/emit-migration-safety.function";
import { encoreMigrationFiles } from "#core/functions/encore-migration-files.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { formatJson } from "#core/functions/format-json.function";
import { generateMember } from "#core/functions/generate-member.function";
import { migrationLockOf } from "#core/functions/migration-lock-of.function";
import { isCommittedMigration } from "#core/functions/is-committed-migration.function";
import { isEngineOutput } from "#core/functions/is-engine-output.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import { compileMigrations } from "#node/functions/compile-migrations.function";
import { discoverMember } from "#node/functions/discover-member.function";
import { encoreApp } from "#node/functions/encore-app.function";
import { encoreOutputIgnored } from "#node/functions/encore-output-ignored.function";
import { probeOwnership } from "#node/functions/probe-ownership.function";
import { probePathsInHost } from "#node/functions/probe-paths-in-host.function";
import { filesUnder } from "#node/functions/files-under.function";
import { generateDocsSite } from "#node/functions/generate-docs-site.function";
import { generatorVersion } from "#node/functions/generator-version.function";
import { hasE2ePages } from "#node/functions/has-e2e-pages.function";
import { isDocsMember } from "#node/functions/is-docs-member.function";
import { hasLoadTests } from "#node/functions/has-load-tests.function";
import { hasTierTests } from "#node/functions/has-tier-tests.function";
import { readResourceTrees } from "#node/functions/read-resource-trees.function";
import { runwayQueues } from "#node/functions/runway-queues.function";
import { writeEngineTree } from "#node/functions/write-engine-tree.function";
import type { GenerateResult } from "#node/types/generate-result.type";
import type { ModuleLoader } from "#node/types/module-loader.type";

/** The committed manifest at the member root. */
const MANIFEST_FILE = "stackra.manifest.json";

/** The tool configs gen writes under `.stackra/` that an authored root config may only merge, never replace. */
const TOOL_CONFIGS = ["vitest", "tsdown"] as const;

/** The closed set of code hatches at the member root (ADR 0295 decision 6, `desktop` after ADR 0326, `pwa`). */
const HATCHES = new Set(["vite", "expo", "metro", "desktop", "pwa"]);

/** The comments a file opens with, and the `Reason:` header a hatch carries among them. */
const LEADING_COMMENTS = /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*/;
const LEADING_REASON = /\breason:/i;

/** An authored root config that imports the generated one (`./.stackra/<tool>.config`, with or without `.ts`). */
const mergesGenerated = (tool: string, source: string): boolean =>
  new RegExp(`["']\\./\\.stackra/${tool}\\.config(?:\\.ts)?["']`).test(source);

/** One whole-file refusal at the member root. */
const refusal = (code: string, file: string, message: string, fix: string): GenError => ({
  code,
  file,
  line: 0,
  column: 0,
  subject: file,
  message,
  fix,
});

/**
 * The `*.extend.ts` hatches at `root` that gen refuses (`tool_reason_missing`, STA-1306): one outside the closed set,
 * or one that does not open with a `Reason:` header. Whether a hatch changes an owned key is not checked yet.
 */
function hatchErrors(root: string): GenError[] {
  const errors: GenError[] = [];
  for (const file of readdirSync(root)
    .filter((name) => name.endsWith(".extend.ts"))
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    .sort()) {
    const tool = file.slice(0, -".extend.ts".length);
    if (!HATCHES.has(tool))
      errors.push(
        refusal(
          "tool_reason_missing",
          file,
          `${file} is not a code hatch gen knows: the closed set is ${[...HATCHES].map((name) => `${name}.extend.ts`).join(", ")}`,
          "move the setting into its typed section of stackra.config.ts, or into one of the known hatches",
        ),
      );
    else if (
      !LEADING_REASON.test(LEADING_COMMENTS.exec(readFileSync(join(root, file), "utf8"))?.[0] ?? "")
    )
      errors.push(
        refusal(
          "tool_reason_missing",
          file,
          `${file} does not open with a \`Reason:\` header`,
          `open ${file} with a comment saying why stackra.config.ts cannot express it: \`// Reason: <why>\``,
        ),
      );
  }
  return errors;
}

/**
 * The files a member commits (ADR 0294 R10, a package's entity list since STA-1874), with a service's compiled migrations
 * (`isCommittedMigration`, STA-2788); the rest is gitignored output.
 */
const COMMITTED = new Set([MANIFEST_FILE, "openapi.json", PACKAGE_ENTITIES_FILE]);

/**
 * Whether `path` is committed: always for the contract files and a service's compiled migrations
 * (`isCommittedMigration`, STA-2788), and for a member of an existing Encore app its output.
 */
const committedIn =
  (host: boolean) =>
  (path: string): boolean =>
    COMMITTED.has(path) ||
    isCommittedMigration(path) ||
    (host &&
      (path.startsWith("../") || ENCORE_HOST_COMMITTED.some((prefix) => path.startsWith(prefix))));

/**
 * The paths of `files` that differ from disk under `root`, written unless `check`. A check passes a missing file that
 * is not committed: a clean clone has no gitignored output until gen runs (STA-1742). A missing compiled migration
 * fails it, since a clean clone holds every committed one (STA-2788).
 */
function write(
  root: string,
  files: readonly GeneratedFile[],
  check: boolean,
  committed: (path: string) => boolean = (path) => COMMITTED.has(path),
): string[] {
  const changed: string[] = [];
  for (const file of files) {
    const path = join(root, file.path);
    const current = existsSync(path) ? readFileSync(path, "utf8") : undefined;
    if (current === file.content) continue;
    if (check && current === undefined && !committed(file.path)) continue;
    changed.push(file.path);
    if (check) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.content);
  }
  return changed;
}

/** The merged `Blueprint` augmentation `compileMigrations` writes for a service's own macros. */
const BLUEPRINT_FILE = ".stackra/gen/blueprint.ts";

/** The `.sql` files of the member-relative `folder` under `root`, as member-relative paths; none when it is absent. */
const sqlFilesOf = (root: string, folder: string): string[] =>
  existsSync(join(root, folder))
    ? readdirSync(join(root, folder))
        .filter((name) => name.endsWith(".sql"))
        .map((name) => `${folder}/${name}`)
    : [];

/**
 * The `.sql` files in `.stackra/migrations`, in a host-app member's Encore copy (`stackra-encore/<member>/migrations`,
 * committed there) and in a package's committed `src/node/database/compiled-migrations` this run did not produce (a renumbered or removed
 * migration), deleted unless `check`, so no runner applies a stale file and none is left committed; with `compiled`
 * (a service's full run, where the migrations ran), also a leftover `.stackra/gen/blueprint.ts`, which would import a
 * deleted macro. `--check` reports them as changed. A manifests pass compiles no migrations, so it leaves them alone
 * (`full`). The `.stackra/migration-safety.json` of a service is rewritten on every run, never left stale.
 */
function staleMigrations(
  root: string,
  files: readonly GeneratedFile[],
  check: boolean,
  run: {
    readonly full: boolean;
    readonly compiled: boolean;
    readonly member: string;
    readonly host: boolean;
  },
): string[] {
  const { full, compiled, member, host } = run;
  if (!full) return [];
  const kept = new Set(files.map((file) => file.path));
  const stale = [
    ...sqlFilesOf(root, MIGRATIONS_DIR),
    ...sqlFilesOf(root, PACKAGE_MIGRATIONS_DIR),
    ...(compiled && host ? sqlFilesOf(root, `${encoreServiceFolder(member)}/migrations`) : []),
  ].filter((path) => !kept.has(path));
  if (compiled && !kept.has(BLUEPRINT_FILE) && existsSync(join(root, BLUEPRINT_FILE)))
    stale.push(BLUEPRINT_FILE);
  if (!check) for (const path of stale) rmSync(join(root, path));
  return stale;
}

/** Whether `content` is an `encore.app` as `emitEncoreApp` writes it: an id and the language, nothing else. */
function isGeneratedApp(content: string): boolean {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const keys = Object.keys(parsed);
    return keys.length === 2 && keys.includes("id") && parsed["lang"] === "typescript";
  } catch {
    return false;
  }
}

/** How many bytes of a file gen reads to find its notice: the header only, never the whole file (a binary or a big one). */
const NOTICE_WINDOW = 2048;

/** How many opening lines may hold the notice: gen writes it on line 1 (`// …`) or line 2 (` * …` under `/**`). */
const NOTICE_LINES = 3;

/** A comment line that opens with the notice, as gen's headers write it (`// `, `/* `, ` * ` or `# ` before it). */
const NOTICE_LINE = new RegExp(
  `^\\s*(?:\\/\\/|\\/\\*+|\\*|#)\\s*${GENERATED_NOTICE.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
);

/** Whether `path` is a regular file, by `lstat`: a link (to a file or a folder, or broken) or a device is not. */
function isRegularFile(path: string): boolean {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * Whether the regular file at `path` is one gen wrote: one of its first lines is a comment that opens with
 * `GENERATED_NOTICE`, as gen's headers do. A file that only quotes the notice elsewhere is the person's. Reads at
 * most `NOTICE_WINDOW` bytes; a file that cannot be read is the person's, never a crash.
 */
function writtenByGen(path: string): boolean {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const buffer = Buffer.alloc(NOTICE_WINDOW);
    const head = buffer.subarray(0, readSync(fd, buffer, 0, NOTICE_WINDOW, 0)).toString("utf8");
    return head
      .split("\n")
      .slice(0, NOTICE_LINES)
      .some((line) => NOTICE_LINE.test(line));
  } catch {
    return false;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** A compiled migration's engine copy, `stackra-encore/<member>/migrations/<name>.sql`. */
const ENGINE_MIGRATION_COPY = new RegExp(`^${ENCORE_SERVICES_DIR}/[^/]+/migrations/[^/]+\\.sql$`);

/** The engine files outside `stackra-encore/` an older Stackra wrote into the member (the wiring suite, its config). */
const LEGACY_ENGINE_FILES = [ENCORE_WIRING_TEST, ENCORE_WIRING_CONFIG] as const;

/**
 * The engine output an older Stackra wrote into a standalone service (ADR 0091, amendment of 2026-12-09): gen's files
 * in `stackra-encore/` and its `encore.app` (`staleEncore` with nothing kept), and the wiring suite and its config under
 * `.stackra/`. A write run deletes them, and the folder once empty; a check run refuses them
 * (`engine_output_in_member`), so a commit that carries them fails `stackra gen --check`. A file there gen did not
 * write is kept and warned, as in a host member.
 */
function legacyEngineOutput(
  root: string,
  check: boolean,
): { readonly stale: string[]; readonly warnings: GenError[]; readonly errors: GenError[] } {
  const { stale, warnings } = staleEncore(root, [], check);
  for (const path of LEGACY_ENGINE_FILES)
    if (isRegularFile(join(root, path))) {
      stale.push(path);
      if (!check) rmSync(join(root, path));
    }
  if (!check) pruneEmptyFolders(join(root, ENCORE_SERVICES_DIR));
  const [first] = stale;
  const errors: GenError[] =
    check && first !== undefined
      ? [
          refusal(
            "engine_output_in_member",
            first,
            `the member holds ${stale.length} engine file(s) an older Stackra wrote here (${first}); the engine tree lives only outside the source tree now`,
            "run `stackra gen` (it deletes the files gen wrote), delete the rest, and commit the deletion; `stackra upgrade` does both",
          ),
        ]
      : [];
  return { stale: check ? [] : stale, warnings, errors };
}

/** Deletes `folder` and every folder under it that holds nothing (after the files in it were deleted). */
function pruneEmptyFolders(folder: string): void {
  if (!existsSync(folder) || !lstatSync(folder).isDirectory()) return;
  for (const entry of readdirSync(folder, { withFileTypes: true }))
    if (entry.isDirectory()) pruneEmptyFolders(join(folder, entry.name));
  if (readdirSync(folder).length === 0) rmSync(folder, { recursive: true, force: true });
}

/**
 * The generated files a member of an existing Encore app no longer has, deleted unless `check`: a file in
 * `stackra-encore/` this run did not produce whose header says gen wrote it, and the member-root `encore.app` an
 * earlier run wrote (its shape says so; the app's own `encore.app` is the only one now). Any other file there is the
 * person's: it is kept and named in a warning (plan item V2, A6: gen deletes only what it wrote), and so is a link or
 * any other non-regular entry, which is never read or followed. Nothing outside those two places is looked at, so the
 * runtime's local identity folder (`.encore/`) is never touched.
 */
function staleEncore(
  root: string,
  files: readonly GeneratedFile[],
  check: boolean,
): { readonly stale: string[]; readonly warnings: GenError[] } {
  const kept = new Set(files.map((file) => file.path));
  const leftovers = filesUnder(join(root, ENCORE_SERVICES_DIR), root).filter(
    (path) => !kept.has(path),
  );
  // `lstat` first: a link or another non-regular entry is the person's, kept and warned, and never read (M4). The
  // compiled SQL copies carry no notice, but only gen writes a `.sql` file into a service's `migrations` folder there.
  const stale = leftovers.filter(
    (path) =>
      isRegularFile(join(root, path)) &&
      (writtenByGen(join(root, path)) || ENGINE_MIGRATION_COPY.test(path)),
  );
  const app = join(root, "encore.app");
  if (isRegularFile(app) && isGeneratedApp(readFileSync(app, "utf8"))) stale.push("encore.app");
  if (!check) for (const path of stale) rmSync(join(root, path));
  const warnings = leftovers
    .filter((path) => !stale.includes(path))
    .map((path): GenError => ({
      ...refusal(
        "generated_folder_authored_file",
        path,
        isRegularFile(join(root, path))
          ? `${path} sits in a folder gen writes, but gen did not write it, so gen keeps it`
          : `${path} is a link or another non-regular entry in a folder gen writes; gen never writes one, so it keeps it`,
        `move ${path} out of gen's service-runtime folder (gen owns it), or delete it if it is a leftover`,
      ),
      severity: "warning",
    }));
  return { stale, warnings };
}

/**
 * Runs gen-core on the member at `root`.
 *
 * @param root - the member root.
 * @param options - `check` compares instead of writing; `backend` picks the TypeScript host; `pass: "manifests"`
 *                  writes the manifest alone; `loader` imports the member's resource classes (`stackra gen` passes
 *                  one); `adoptExistingMigrations` locks a service's own migrations as applied when it has no lock yet.
 * @throws Error when package.json, tsconfig.json or a dependency manifest cannot be read.
 * @example
 * const { errors, changed } = await generate("packages/commerce/loyalty-kit", { check: true });
 */
export async function generate(
  root: string,
  options: {
    readonly check?: boolean;
    readonly backend?: "tsgo" | "ts6";
    readonly pass?: "manifests";
    readonly loader?: ModuleLoader;
    /** The staged checks (`STAGED_REFUSAL_CODES`) refuse instead of warning; default `STACKRA_GEN_STRICT=1`. */
    readonly strict?: boolean;
    /**
     * `stackra gen --adopt-existing-migrations` (STA-2877): a service with no migration lock yet takes its own
     * migrations on disk as already applied, so the lock this run writes names them, a banned statement or a newer
     * authoring rule included (marked `grandfathered`). Ignored once a lock exists and under `check`.
     */
    readonly adoptExistingMigrations?: boolean;
    /**
     * The engine root of this member, absolute and outside the source tree (ADR 0091, amendment of 2026-12-09): a
     * service's full write run writes its engine tree there (`writeEngineTree`). Absent, the engine tree is not
     * written; a member of an existing Encore app ignores it, since its output stays in the member.
     */
    readonly engine?: string;
  } = {},
): Promise<GenerateResult> {
  const strict = options.strict ?? process.env["STACKRA_GEN_STRICT"] === "1";
  // A docs app or a docs member has no classes to discover: its run assembles the site (ADR 0002, 2026-10-27
  // amendment; ADR 0514 amendment of 2026-11-09).
  if (existsSync(join(root, DOCS_CONFIG_FILE)) || isDocsMember(root))
    return options.pass === "manifests"
      ? { errors: [], files: [], changed: [] }
      : generateDocsSite(root, options.check === undefined ? {} : { check: options.check });
  // The resource trees are read once, from the first discovery; a rediscovery after writing clients keeps them.
  let trees: Awaited<ReturnType<typeof readResourceTrees>>["trees"];
  // Whether this service owns the app's probe routes, read once, from the first discovery (STA-3274). A v2 service
  // (authored src/main.ts) is no runtime service, so it never owns them; nor does any other layout.
  // A holder, not a `let`: the closure fills it, and the refusals below read it after discovery ran.
  const probes: { found?: ReturnType<typeof probeOwnership> } = {};
  const discover = async () => {
    const found = await discoverMember(
      root,
      options.backend === undefined ? {} : { backend: options.backend },
    );
    if (probes.found === undefined && found.layout === "service" && found.authoredMain !== true)
      probes.found = probeOwnership(root);
    const owned = probes.found?.owns === true ? { ...found, probes: true as const } : found;
    return trees === undefined ? owned : { ...owned, resourceTrees: trees };
  };
  const manifestPath = join(root, MANIFEST_FILE);
  const previous = existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, "utf8")) as StackraManifest)
    : undefined;
  const check = options.check === true;
  let ir = await discover();
  const read = await readResourceTrees(root, ir, options.loader);
  if (read.errors.length > 0) return { errors: read.errors, files: [], changed: [] };
  if (read.trees !== undefined) {
    trees = read.trees;
    ir = { ...ir, resourceTrees: trees };
  }
  // Gen's own version, so the @stackra/app floor never exceeds it (STA-1571); absent when gen is bundled elsewhere.
  const version = generatorVersion();
  const base = version === undefined ? { strict } : { strict, generatorVersion: version };
  let result = generateMember(
    ir,
    previous,
    options.pass === undefined ? base : { ...base, pass: options.pass },
  );
  const partial: string[] = [];
  if (result.errors.length > 0 && !check && options.pass === undefined) {
    const clients = generateMember(ir, previous, { ...base, pass: "clients" });
    if (clients.errors.length === 0) partial.push(...write(root, clients.files, false));
    if (partial.length > 0) {
      ir = await discover();
      result = generateMember(ir, previous, base);
    }
    // Still refused: the manifest alone, when only workspace services still to come stand in its way.
    const manifest =
      result.errors.length > 0
        ? generateMember(ir, previous, { ...base, pass: "manifests" })
        : undefined;
    if (manifest?.errors.length === 0) partial.push(...write(root, manifest.files, false));
  }
  // A warning of the full pass prints beside the outcome and never blocks it (STA-340).
  const warnings = result.warnings ?? [];
  if (result.errors.length > 0)
    return { errors: result.errors, warnings, files: [], changed: partial };
  // A package ships its manifest: a host's gen reads it under node_modules (ADR 0158, STA-1308).
  if (check && ir.layout === "package") {
    const { files } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      readonly files?: unknown;
    };
    if (Array.isArray(files) && !files.includes(MANIFEST_FILE))
      return {
        errors: [
          {
            code: "manifest_unshipped",
            file: "package.json",
            line: 0,
            column: 0,
            subject: "files",
            message: `package.json \`files\` leaves out ${MANIFEST_FILE}, so a host cannot read this package's drivers, configs and identities`,
            fix: `add "${MANIFEST_FILE}" to \`files\` in package.json`,
          },
        ],
        warnings,
        files: [],
        changed: partial,
      };
  }
  // An authored root tool config is never overwritten. One that merges the generated config is kept (and the vitest
  // shim is not written); any other is refused (STA-1296, STA-1297; every generated tool config since STA-1306). A
  // code hatch outside the closed set or without its `Reason:` header is refused too.
  // The Encore app file of a service, with an empty id; a root runway still carrying the removed engine block and a
  // stray encore.app at the repository root are refused (STA-1322, V13).
  // A v2 service (authored src/main.ts, STA-344) is not an Encore app yet, so it gets no encore.app.
  // Inside an existing Encore app (STA-2932) the member is that app's service: no encore.app of its own, the app's
  // tsconfig.json `paths` block instead, and its Encore output committed.
  const encoreService =
    ir.layout === "service" && ir.authoredMain !== true && options.pass === undefined;
  const encore = encoreApp(root, encoreService);
  const host = encore.host !== undefined && encoreService;
  const nested =
    host &&
    existsSync(join(root, "encore.app")) &&
    !isGeneratedApp(readFileSync(join(root, "encore.app"), "utf8"))
      ? [
          refusal(
            "service_app_nested",
            "encore.app",
            "an authored encore.app sits at the member root inside an existing app, so the service runtime would see two apps",
            "move its settings into the app's own encore.app and delete this one",
          ),
        ]
      : [];
  // The compiled migrations of a service, its declared packages' included (ADR 0159, stackra-248). A package with
  // migrations of its own gets them too, with what they build on, beside the generated check that applies, reverts and
  // re-applies them (STA-1689); not in `.stackra/migrations`, so its tests' memory database still builds from entities.
  const ownMigrations = join(root, "src/node/database/migrations");
  const checked =
    ir.layout === "package" &&
    existsSync(ownMigrations) &&
    readdirSync(ownMigrations).some((name) => name.endsWith(".migration.ts"));
  // The committed migration lock freezes what a database may already have applied (STA-2160). Only a service
  // applies migrations, so only a service is locked: a package's own migrations are checked, and frozen by the lock
  // of each service that hosts them.
  const lock =
    ir.layout === "service" ? migrationLockOf(previous) : { locked: [], errors: [] as GenError[] };
  const migrations =
    (ir.layout === "service" || checked) && options.pass === undefined
      ? lock.errors.length > 0
        ? { files: [], errors: lock.errors }
        : await compileMigrations(root, ir, {
            locked: lock.locked,
            // A check writes nothing, so it adopts nothing: it judges the committed lock as it is (STA-2877).
            ...(options.adoptExistingMigrations === true && !check ? { adoptExisting: true } : {}),
          })
      : { files: [], errors: [] };
  // Every job queue but `default` is provisioned in each environment of the service's runway (STA-1727).
  const queues =
    ir.layout === "service" && options.pass === undefined
      ? runwayQueues(root, result.manifest)
      : [];
  const migrationFiles = checked
    ? [
        ...migrations.files.map((file) => ({
          ...file,
          path: file.path.replace(`${MIGRATIONS_DIR}/`, ".stackra/tests/migrations/"),
        })),
        ...(migrations.files.length > 0 ? emitMigrationsCheck(ir) : []),
      ]
    : [
        ...migrations.files,
        // The ADR 0159 class of each migration, which `runway evidence` reads, empty without one (STA-2866).
        ...(migrations.safety === undefined ? [] : [emitMigrationSafety(migrations.safety)]),
      ];
  // Encore reads migrations only from a local folder, so a
  // service's compiled files are copied under its Encore service too. Encore runs each file in one transaction, so
  // an online step's copy builds in its plain form (ADR 0159, amendment of 2026-11-10). An adopted history's file is
  // copied as it is: Encore already applied it byte for byte (STA-2936).
  const encoreFiles = !encoreService
    ? []
    : [
        ...encore.files,
        ...encoreMigrationFiles(
          migrations.files,
          encoreServiceFolder(ir.member),
          migrations.adopted ?? [],
        ),
      ];
  const errors = [
    ...hatchErrors(root),
    ...encore.errors,
    ...nested,
    ...migrations.errors,
    ...queues,
    // A root runway `probes.service` that names no service of the app: no service would answer /readyz (STA-3274).
    ...(encoreService ? (probes.found?.errors ?? []) : []),
    // Another route of the host app on /healthz or /readyz, beside the owner's probe routes (STA-3274).
    ...(host && encore.host !== undefined && probes.found?.owns === true
      ? probePathsInHost(root, encore.host)
      : []),
  ];
  // A service's manifest takes this run's migration lock, in apply order; with no migration it has no section.
  const manifestFiles =
    ir.layout !== "service" || migrations.lock === undefined
      ? result.files
      : result.files.map((file) =>
          file.path === MANIFEST_FILE
            ? { ...file, content: formatJson({ ...result.manifest, migrations: migrations.lock }) }
            : file,
        );
  let files = [...manifestFiles, ...encoreFiles, ...migrationFiles];
  // A member with an `.int.test.ts`, its own or gen's, gets the integration-tier config beside the unit one
  // (`stackra test --tier int`), so the generated tenant-isolation test runs with no authored int test beside it; one
  // with a `.contract.test.ts` gets the contract-tier config the same way (`stackra test --tier contract`), and one
  // with a `.worker.test.ts` the worker-tier config (`stackra test --tier worker`, on workerd, ADR 0542).
  // A service an environment sends to Cloudflare Workers gets gen's worker smoke test, so the `worker` tier has a
  // subject with no authored test beside it (ADR 0542 decision 11); without a Workers target nothing changes.
  const workerSmoke = emitWorkerSmokeTest(ir);
  if (workerSmoke !== undefined) files.push(workerSmoke);
  if (files.some((file) => file.path === ".stackra/vitest.config.ts")) {
    const paths = files.map((file) => file.path);
    for (const tier of ["int", "contract", "worker"] as const)
      if (hasTierTests(root, tier, paths)) files.push(emitTierConfig(ir.package, tier));
  }
  // A member with a `.load.test.ts` gets the load-tier config beside the unit one (`stackra test --tier load`, STA-317).
  if (files.some((file) => file.path === ".stackra/vitest.config.ts") && hasLoadTests(root))
    files.push(emitLoadTierConfig(ir.package));
  // A package with a `<name>.e2e.page.tsx` gets the Vite app that renders it and the Playwright config that runs the
  // `.e2e.test.ts` specs against it (`stackra test --tier e2e`; ADR 0022, 2026-11-09).
  if (ir.layout === "package" && hasE2ePages(root)) files.push(...emitE2ePageFiles(ir.package));
  for (const tool of TOOL_CONFIGS) {
    const config = `${tool}.config.ts`;
    if (
      !files.some((file) => file.path === `.stackra/${config}`) ||
      !existsSync(join(root, config))
    )
      continue;
    const authored = readFileSync(join(root, config), "utf8");
    if (authored.includes(GENERATED_NOTICE)) continue;
    if (!mergesGenerated(tool, authored))
      errors.push(
        refusal(
          "shim_authored",
          config,
          `an authored ${config} sits at the member root and does not import ./.stackra/${tool}.config, so the generated config never loads`,
          tool === "vitest"
            ? 'merge the generated config, loaded so the file still loads before gen has run: `const generated = await loadGeneratedConfig(new URL("./.stackra/vitest.config.ts", import.meta.url))` from `@stackra/vitest-config/generated`, or delete the file so gen writes the shim'
            : `import the generated config and merge it: \`import generated from "./.stackra/${tool}.config"\` and extend it, or delete the file so gen writes the shim`,
        ),
      );
    // An authored root config that loads the generated one is kept, and the shim is not written over it; an authored
    // tsdown config sets its own `dts`, so the declaration tsconfig goes with the shim.
    else
      files = files.filter(
        (file) => file.path !== config && !(tool === "tsdown" && file.path === ROOT_DTS_TSCONFIG),
      );
  }
  if (
    files.some((file) => file.path === ROOT_DTS_TSCONFIG) &&
    existsSync(join(root, ROOT_DTS_TSCONFIG)) &&
    !readFileSync(join(root, ROOT_DTS_TSCONFIG), "utf8").includes(GENERATED_NOTICE)
  )
    errors.push(
      refusal(
        "shim_authored",
        ROOT_DTS_TSCONFIG,
        `an authored ${ROOT_DTS_TSCONFIG} sits at the member root, where gen writes the declaration build's tsconfig`,
        "delete it so gen writes it, or author a root tsdown.config.ts that imports ./.stackra/tsdown.config.ts and sets its own `dts`",
      ),
    );
  // The Expo config is gen's alone: an authored app.json or app.config.ts at the root would shadow or be overwritten.
  if (files.some((file) => file.path === "app.config.ts")) {
    if (existsSync(join(root, "app.json")))
      errors.push(
        refusal(
          "shim_authored",
          "app.json",
          "an authored app.json sits beside the generated Expo config, so two files state the app's Expo settings",
          "move its settings into the `expo` section of defineApp (gen writes the owned keys) and delete app.json",
        ),
      );
    if (
      existsSync(join(root, "app.config.ts")) &&
      !readFileSync(join(root, "app.config.ts"), "utf8").includes(GENERATED_NOTICE)
    )
      errors.push(
        refusal(
          "shim_authored",
          "app.config.ts",
          "an authored app.config.ts sits at the member root, where gen writes the Expo config shim",
          "move its settings into the `expo` section of defineApp and delete the file",
        ),
      );
  }
  // The generated Encore files import `./database` (and their other peers) for its side effects; a package.json
  // `"sideEffects": false` lets Encore's bundler drop that import, so the service boots with no database (STA-2794).
  const encoreFolder = `${encoreServiceFolder(ir.member)}/`;
  if (files.some((file) => file.path.startsWith(encoreFolder))) {
    const { sideEffects } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      readonly sideEffects?: unknown;
    };
    if (sideEffects === false)
      errors.push(
        refusal(
          "service_side_effects_dropped",
          "package.json",
          `package.json declares "sideEffects": false, which lets the service runtime's bundler drop the side-effect imports of the generated ${encoreFolder} files (import "./database"), so the service boots with "no database url was provided"`,
          'delete "sideEffects" from package.json: a service is bundled as an app, and the generated service files rely on side effects',
        ),
      );
  }
  // Integration events the relay would hand to the in-process memory broker and lose: refused in a deployed
  // environment, a warning in dev (`outbox_broker_in_memory`, STA-3846).
  const brokerFindings = options.pass === undefined ? checkEventBroker(ir) : [];
  errors.push(...brokerFindings.filter((finding) => finding.severity === undefined));
  // A locked migration that breaks a rule added since its lock warns (`migration_rule_frozen`, STA-2160).
  const compiledWarnings = [
    ...warnings,
    ...(migrations.warnings ?? []),
    ...brokerFindings.filter((finding) => finding.severity !== undefined),
  ];
  if (errors.length > 0) return { errors, warnings: compiledWarnings, files: [], changed: partial };
  // A listener of a contract-only producer's event that the producer's contract does not subscribe (STA-1910): a
  // warning, and a refusal under strict, which writes nothing.
  const unsubscribed = options.pass === undefined ? checkSubscriptions(ir, strict) : [];
  if (strict && unsubscribed.length > 0)
    return { errors: unsubscribed, warnings: compiledWarnings, files: [], changed: partial };
  result = { ...result, files };
  // A standalone service's engine tree goes to the engine root, never into the member (ADR 0091, amendment of
  // 2026-12-09); a host-app member keeps its output in the member, where its app builds from git.
  const standalone = encoreService && !host;
  const memberFiles = standalone
    ? result.files.filter((file) => !isEngineOutput(file.path))
    : result.files;
  const engineFiles = standalone ? result.files.filter((file) => isEngineOutput(file.path)) : [];
  // The host member's leftovers: gen's own are deleted (unless `check`), anything else is kept and warned (V2). A
  // standalone service's whole engine tree in the member is a leftover of an older Stackra.
  const leftovers = host
    ? { ...staleEncore(root, result.files, check), errors: [] }
    : standalone
      ? legacyEngineOutput(root, check)
      : { stale: [], warnings: [], errors: [] };
  if (leftovers.errors.length > 0)
    return {
      errors: leftovers.errors,
      warnings: [...compiledWarnings, ...leftovers.warnings],
      files: [],
      changed: partial,
    };
  const engineWritten =
    options.engine !== undefined && !check && engineFiles.length > 0
      ? writeEngineTree(root, options.engine, engineFiles)
      : [];
  // A runway `dlq: false` an Encore subscription cannot honour (STA-2050).
  const queueWarnings = options.pass === undefined ? checkQueueSettings(ir, result.manifest) : [];
  const reported = [
    ...compiledWarnings,
    ...leftovers.warnings,
    ...unsubscribed,
    ...queueWarnings,
    ...(host
      ? encoreOutputIgnored(
          root,
          result.files.map((file) => file.path),
        )
      : []),
  ];
  return {
    errors: [],
    files: result.files,
    ...(reported.length > 0 ? { warnings: reported } : {}),
    changed: [
      ...new Set([
        ...partial,
        ...write(root, memberFiles, check, committedIn(host)),
        ...leftovers.stale,
        ...engineWritten,
        ...staleMigrations(root, result.files, check, {
          full: options.pass === undefined,
          compiled: ir.layout === "service" && options.pass === undefined,
          member: ir.member,
          host,
        }),
      ]),
    ],
  };
}
