/**
 * Stackra file contract:
 * Purpose: unit tests of `readAdoptedMigrations` (STA-2936): a service module's `database/applied` files as adopted
 *          units in version order (10 after 9), each with its id, bytes, `.down.sql` and a SHA-256 that changes with
 *          one byte; nothing for a member without the folder; and the refusals: two modules adopting
 *          (`migration_adopted_twice`), a file that is not an applied migration (`migration_adopted_name`), a version
 *          used twice (`migration_adopted_version_twice`), a `.down.sql` alone (`migration_adopted_down_orphan`), a
 *          file that is not UTF-8 (`migration_adopted_encoding`) and a package's folder (`migration_adopted_layout`).
 * Boundary: test only; writes under the OS temp folder and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (amendment of 2026-11-30); STA-2936.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { readAdoptedMigrations } from "#node/functions/read-adopted-migrations.function";

/** The roots written by this file. */
const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Writes a member with `files` and returns its root. */
function member(files: Readonly<Record<string, string | Buffer>>): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-adopted-"));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** The applied folder of the people module. */
const APPLIED = "src/modules/people/database/applied";

const SERVICE = { layout: "service" } as const;

/** The SHA-256 of a one-file history whose up file is `up`. */
const sha = (up: string): string | undefined =>
  readAdoptedMigrations(member({ [`${APPLIED}/1_people.up.sql`]: up }), SERVICE).units[0]?.sha256;

describe(readAdoptedMigrations, () => {
  it("reads the applied files in version order, byte for byte, with their down files", () => {
    const up = "-- Encore applied this\r\nCREATE TABLE people (id TEXT PRIMARY KEY);\n";
    const root = member({
      [`${APPLIED}/1_people.up.sql`]: up,
      [`${APPLIED}/1_people.down.sql`]: "DROP TABLE people;\n",
      [`${APPLIED}/9_search_trgm.up.sql`]: "CREATE EXTENSION IF NOT EXISTS pg_trgm;\n",
      [`${APPLIED}/10_erasure.up.sql`]: "UPDATE people SET name = NULL WHERE erased;\n",
      "src/modules/billing/database/migrations/0001-create-invoices.migration.ts": "export {};\n",
    });
    const { units, errors } = readAdoptedMigrations(root, SERVICE);
    expect(errors).toEqual([]);
    expect(units.map((unit) => [unit.id, unit.adopted?.version, unit.file])).toEqual([
      ["people.applied_1_people", 1, `${APPLIED}/1_people.up.sql`],
      ["people.applied_9_search_trgm", 9, `${APPLIED}/9_search_trgm.up.sql`],
      ["people.applied_10_erasure", 10, `${APPLIED}/10_erasure.up.sql`],
    ]);
    expect(units[0]?.adopted).toEqual({
      name: "1_people",
      version: 1,
      up,
      down: "DROP TABLE people;\n",
    });
    expect(units[0]?.steps[0]?.inverse).not.toBe(false);
    expect(units[1]?.adopted?.down).toBeUndefined();
    expect(units[0]?.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("locks one byte: the SHA-256 changes with any byte of a file", () => {
    expect(sha("CREATE TABLE people ();\n")).toBe(sha("CREATE TABLE people ();\n"));
    expect(sha("CREATE TABLE people ();\n")).not.toBe(sha("CREATE TABLE people ();\r\n"));
  });

  it("finds nothing in a member without an applied folder", () => {
    expect(readAdoptedMigrations(member({ "package.json": "{}" }), SERVICE)).toEqual({
      units: [],
      errors: [],
    });
  });

  it("refuses two modules that each adopt a history", () => {
    const root = member({
      [`${APPLIED}/1_people.up.sql`]: "select 1;\n",
      "src/modules/billing/database/applied/1_billing.up.sql": "select 1;\n",
    });
    expect(readAdoptedMigrations(root, SERVICE).errors.map((error) => error.code)).toEqual([
      "migration_adopted_twice",
      "migration_adopted_twice",
    ]);
  });

  it("refuses a misnamed file, a version used twice and a down file alone", () => {
    const root = member({
      [`${APPLIED}/1_people.up.sql`]: "select 1;\n",
      [`${APPLIED}/01_again.up.sql`]: "select 2;\n",
      [`${APPLIED}/2_wiring.down.sql`]: "select 3;\n",
      [`${APPLIED}/README.md`]: "notes\n",
    });
    expect(
      readAdoptedMigrations(root, SERVICE).errors.map((error) => [error.code, error.subject]),
    ).toEqual([
      ["migration_adopted_version_twice", "1_people.up.sql"],
      ["migration_adopted_name", "README.md"],
      ["migration_adopted_down_orphan", "2_wiring.down.sql"],
    ]);
  });

  it("refuses a file that is not UTF-8, which could not come back byte for byte", () => {
    const root = member({ [`${APPLIED}/1_people.up.sql`]: Buffer.from([0x73, 0xff, 0x0a]) });
    expect(readAdoptedMigrations(root, SERVICE).errors.map((error) => error.code)).toEqual([
      "migration_adopted_encoding",
    ]);
  });

  it("refuses a package's applied folder: only a service applies migrations", () => {
    const root = member({ "src/node/database/applied/1_x.up.sql": "select 1;\n" });
    expect(
      readAdoptedMigrations(root, { layout: "package" }).errors.map((error) => error.code),
    ).toEqual(["migration_adopted_layout"]);
  });
});
