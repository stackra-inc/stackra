/**
 * Stackra file contract:
 * Purpose: `readAdoptedMigrations`, the applied raw-SQL history a service module adopts (STA-2936): the files of
 *          `src/modules/<key>/database/applied/`, each `<version>_<name>.up.sql` with its `.down.sql` when it has
 *          one, exactly as the existing app's runner applied them, as adopted `MigrationUnit`s in version order. Each
 *          is `<key>.applied_<name>`, locked by the SHA-256 of its name and bytes, so the compiled stream reproduces it
 *          byte for byte and numbers the compiled migrations after its highest version. It is never compiled, so the
 *          authoring rules of `compileMigration` (the column comment, the module's Postgres schema) do not apply: its
 *          tables stay where it put them, `public` included.
 * Boundary: reads the folders and nothing else. One module of a member adopts a history, since a member has one
 *           database and one version sequence (`migration_adopted_twice`); only a service applies migrations
 *           (`migration_adopted_layout` for a package's `src/node/database/applied`). A file that is not
 *           `<digits>_<name>.up.sql` or `.down.sql` (`migration_adopted_name`), a version used twice
 *           (`migration_adopted_version_twice`), a `.down.sql` without its `.up.sql`
 *           (`migration_adopted_down_orphan`) and a file that is not UTF-8, which could not be written back byte for
 *           byte (`migration_adopted_encoding`), are refused.
 * Runtime: node
 * Governing contract: ADR 0159 (amendment of 2026-11-30: an adopted history); STA-2936.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { folderKey } from "#core/functions/folder-key.function";
import { isModuleFolder } from "#core/functions/is-module-folder.function";
import { splitSqlStatements } from "#core/functions/split-sql-statements.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { MigrationUnit } from "#core/types/migration-unit.type";
import type { RefusalCode } from "#core/types/refusal-code.type";

/** The folder of a module that holds its adopted history. */
const APPLIED = "database/applied";

/** An adopted file name, as Encore's runner reads one: the version, the name, the direction. */
const ADOPTED_FILE = /^(\d+)_([^.]+)\.(up|down)\.sql$/;

/** One whole-file refusal. */
const refusal = (
  code: RefusalCode,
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

/** The sorted entries of `directory`, or none when it does not exist. */
function entriesOf(directory: string): string[] {
  if (!existsSync(directory)) return [];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return readdirSync(directory).sort();
}

/** The lowercase hex SHA-256 that locks one adopted file: of its name and both texts, byte for byte. */
const adoptedSha256 = (name: string, up: string, down: string | undefined): string =>
  createHash("sha256")
    .update(JSON.stringify([name, up, down ?? false]))
    .digest("hex");

/**
 * The adopted history of the member at `root`.
 *
 * @param root - the member root.
 * @param ir - its discovered IR (`layout`).
 * @example
 * readAdoptedMigrations("services/academy/people", ir).units.map((unit) => unit.id);
 * // ["people.applied_1_people", "people.applied_2_wiring", …]
 */
export function readAdoptedMigrations(
  root: string,
  ir: Pick<MemberIR, "layout">,
): { readonly units: readonly MigrationUnit[]; readonly errors: readonly GenError[] } {
  const errors: GenError[] = [];
  if (ir.layout !== "service") {
    const folder = join(root, "src/node", APPLIED);
    return existsSync(folder)
      ? {
          units: [],
          errors: [
            refusal(
              "migration_adopted_layout",
              relative(root, folder),
              relative(root, folder),
              "only a service applies migrations, so only a service module adopts an applied history",
              "move the history to the service that owns the database, under src/modules/<key>/database/applied",
            ),
          ],
        }
      : { units: [], errors: [] };
  }
  const modules = entriesOf(join(root, "src/modules"))
    .filter((folder) => isModuleFolder(folder))
    .map((folder) => ({ key: folderKey(folder), dir: join(root, "src/modules", folder, APPLIED) }))
    .filter((module) => entriesOf(module.dir).length > 0);
  if (modules.length > 1)
    return {
      units: [],
      errors: modules.map((module) =>
        refusal(
          "migration_adopted_twice",
          relative(root, module.dir),
          module.key,
          `${modules.map((each) => `\`${each.key}\``).join(" and ")} each adopt an applied history, but a member has one database and one version sequence`,
          "keep the whole applied history in one module's database/applied, in the order its runner applied it",
        ),
      ),
    };
  const [module] = modules;
  if (module === undefined) return { units: [], errors: [] };
  const ups = new Map<string, { readonly version: number; readonly name: string }>();
  const downs = new Set<string>();
  const versions = new Map<number, string>();
  for (const entry of entriesOf(module.dir)) {
    const file = relative(root, join(module.dir, entry));
    const match = ADOPTED_FILE.exec(entry);
    if (match === null) {
      errors.push(
        refusal(
          "migration_adopted_name",
          file,
          entry,
          `${entry} is not an applied migration file: database/applied holds only \`<version>_<name>.up.sql\` and \`<version>_<name>.down.sql\``,
          "keep the file names the existing runner applied, and move anything else out of database/applied",
        ),
      );
      continue;
    }
    const [, digits = "", rest = "", direction] = match;
    const name = `${digits}_${rest}`;
    if (direction === "down") {
      downs.add(name);
      continue;
    }
    const version = Number(digits);
    const twin = versions.get(version);
    if (twin !== undefined) {
      errors.push(
        refusal(
          "migration_adopted_version_twice",
          file,
          entry,
          `${entry} and ${twin}.up.sql are both version ${version}, and a database records one file per version`,
          "keep the one file the existing database applied at that version",
        ),
      );
      continue;
    }
    versions.set(version, name);
    ups.set(name, { version, name });
  }
  for (const name of downs)
    if (!ups.has(name))
      errors.push(
        refusal(
          "migration_adopted_down_orphan",
          relative(root, join(module.dir, `${name}.down.sql`)),
          `${name}.down.sql`,
          `${name}.down.sql has no ${name}.up.sql beside it`,
          `restore ${name}.up.sql, or delete the .down.sql`,
        ),
      );
  // Gen writes text, so only a file that is UTF-8 comes back byte for byte.
  const texts = new Map<string, string>();
  for (const name of [...ups.keys()].flatMap((each) => [
    `${each}.up.sql`,
    ...(downs.has(each) ? [`${each}.down.sql`] : []),
  ])) {
    const bytes = readFileSync(join(module.dir, name));
    const text = bytes.toString("utf8");
    if (Buffer.from(text, "utf8").equals(bytes)) texts.set(name, text);
    else
      errors.push(
        refusal(
          "migration_adopted_encoding",
          relative(root, join(module.dir, name)),
          name,
          `${name} is not UTF-8, so gen could not write it back byte for byte`,
          "convert the file to UTF-8 only if its runner's checksum allows it; otherwise keep the history outside Stackra",
        ),
      );
  }
  if (errors.length > 0) return { units: [], errors };
  const units = [...ups.values()]
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    .sort((a, b) => a.version - b.version)
    .map(({ version, name }): MigrationUnit => {
      const up = texts.get(`${name}.up.sql`) ?? "";
      const down = texts.get(`${name}.down.sql`);
      return {
        id: `${module.key}.applied_${name}`,
        owner: "member",
        file: relative(root, join(module.dir, `${name}.up.sql`)),
        after: [],
        steps: [
          {
            sql: splitSqlStatements(up),
            transactional: true,
            inverse: down === undefined ? false : splitSqlStatements(down),
          },
        ],
        sha256: adoptedSha256(name, up, down),
        adopted: { name, version, up, ...(down === undefined ? {} : { down }) },
      };
    });
  return { units, errors: [] };
}
