/**
 * Stackra file contract:
 * Purpose: unit tests of `checkMigrationLock`: a lock every unit matches passes, and so does a migration the lock does
 *          not name (still editable); a locked migration that compiles to other SQL is `migration_locked_changed`, one
 *          that is gone is `migration_locked_missing`, and a locked migration after its module's unlocked previous one
 *          or after an unlocked `after` id is `migration_lock_gap`. An adopted file (STA-2936) is locked by its bytes,
 *          has no gap against its module's compiled migrations, and one not locked yet is `migration_adopted_late`
 *          once a compiled migration or a later adopted version is locked.
 * Boundary: test only; units and locks are built inline.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (2026-10-23 note: the SHA-256 lock; amendment of
 *                     2026-11-30: an adopted history); STA-2160; STA-2936.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkMigrationLock } from "#core/functions/check-migration-lock.function";
import type { LockedMigration } from "#core/types/locked-migration.type";
import type { MigrationUnit } from "#core/types/migration-unit.type";

/** A 64-character hex SHA-256 made of one repeated digit. */
const sha = (digit: string): string => digit.repeat(64);

/** A one-step unit with `sha256`. */
const unit = (id: string, sha256: string, after: readonly string[] = []): MigrationUnit => ({
  id,
  owner: "member",
  file: `src/modules/${id.slice(0, id.indexOf("."))}/database/migrations/${id}.migration.ts`,
  after,
  needs: [],
  steps: [{ sql: [`select '${id}'`], transactional: true, inverse: [] }],
  sha256,
});

/** The lock entry of `id`. */
const lock = (id: string, sha256: string): LockedMigration => ({ id, sha256 });

/** One adopted file of the people module, version `version`. */
const adopted = (version: number, name: string, sha256: string): MigrationUnit => ({
  id: `people.applied_${version}_${name}`,
  owner: "member",
  file: `src/modules/people/database/applied/${version}_${name}.up.sql`,
  after: [],
  steps: [{ sql: [`create table ${name} ()`], transactional: true, inverse: false }],
  sha256,
  adopted: { name: `${version}_${name}`, version, up: `create table ${name} ();\n` },
});

describe(checkMigrationLock, () => {
  it("passes a lock every unit still matches, and a new migration the lock does not name", () => {
    expect(
      checkMigrationLock(
        [lock("billing.0001_create_invoices", sha("1"))],
        [unit("billing.0001_create_invoices", sha("1")), unit("billing.0002_add_totals", sha("2"))],
      ),
    ).toEqual([]);
  });

  it("passes everything when nothing is locked", () => {
    expect(checkMigrationLock([], [unit("billing.0001_create_invoices", sha("1"))])).toEqual([]);
  });

  it("refuses a locked migration that compiles to other SQL now", () => {
    const errors = checkMigrationLock(
      [lock("billing.0001_create_invoices", sha("1"))],
      [unit("billing.0001_create_invoices", sha("9"))],
    );
    expect(errors).toEqual([
      expect.objectContaining({
        code: "migration_locked_changed",
        subject: "billing.0001_create_invoices",
        file: "src/modules/billing/database/migrations/billing.0001_create_invoices.migration.ts",
      }),
    ]);
    expect(errors[0]?.message).toContain("111111111111 locked, 999999999999 now");
  });

  it("refuses a locked migration that is gone", () => {
    expect(
      checkMigrationLock(
        [
          lock("billing.0001_create_invoices", sha("1")),
          lock("search.0001_create_text_functions", sha("2")),
        ],
        [unit("billing.0001_create_invoices", sha("1"))],
      ),
    ).toEqual([
      expect.objectContaining({
        code: "migration_locked_missing",
        file: "stackra.manifest.json",
        subject: "search.0001_create_text_functions",
      }),
    ]);
  });

  it("refuses a locked migration whose module's previous migration is not locked", () => {
    // billing.0002 was locked; billing.0001 was added (or unlocked) since, so it would run after an applied one.
    expect(
      checkMigrationLock(
        [lock("billing.0002_add_totals", sha("2"))],
        [unit("billing.0001_create_invoices", sha("1")), unit("billing.0002_add_totals", sha("2"))],
      ).map((error) => [error.code, error.subject, error.message.includes("billing.0001")]),
    ).toEqual([["migration_lock_gap", "billing.0002_add_totals", true]]);
  });

  it("refuses a locked migration whose after id is not locked, and ignores another module's previous one", () => {
    expect(
      checkMigrationLock(
        [lock("billing.0001_create_invoices", sha("1"))],
        [
          unit("audit.0001_create_entries", sha("3")),
          unit("billing.0001_create_invoices", sha("1"), ["search.0001_create_text_functions"]),
          unit("search.0001_create_text_functions", sha("2")),
        ],
      ).map((error) => [error.code, error.message.includes("search.0001_create_text_functions")]),
    ).toEqual([["migration_lock_gap", true]]);
  });

  describe("an adopted history (STA-2936)", () => {
    it("locks an adopted file by its bytes, and has no gap against its module's own migrations", () => {
      expect(
        checkMigrationLock(
          [lock("people.applied_1_people", sha("1"))],
          [adopted(1, "people", sha("1")), unit("people.0001_add_notes", sha("2"))],
        ),
      ).toEqual([]);
      expect(
        checkMigrationLock(
          [lock("people.applied_1_people", sha("1"))],
          [adopted(1, "people", sha("8"))],
        ).map((error) => error.code),
      ).toEqual(["migration_locked_changed"]);
      expect(
        checkMigrationLock([lock("people.applied_1_people", sha("1"))], []).map(
          (error) => error.code,
        ),
      ).toEqual(["migration_locked_missing"]);
    });

    it("takes a new adopted file only before anything compiled is locked, and only above the locked versions", () => {
      expect(
        checkMigrationLock(
          [lock("people.applied_1_people", sha("1"))],
          [adopted(1, "people", sha("1")), adopted(2, "wiring", sha("2"))],
        ),
      ).toEqual([]);
      expect(
        checkMigrationLock(
          [
            lock("people.applied_1_people", sha("1")),
            lock("outbox.0001_create_messages", sha("3")),
          ],
          [
            adopted(1, "people", sha("1")),
            adopted(2, "wiring", sha("2")),
            unit("outbox.0001_create_messages", sha("3")),
          ],
        ).map((error) => [error.code, error.subject]),
      ).toEqual([["migration_adopted_late", "people.applied_2_wiring"]]);
      expect(
        checkMigrationLock(
          [lock("people.applied_7_search", sha("7"))],
          [adopted(4, "documents", sha("4")), adopted(7, "search", sha("7"))],
        ).map((error) => [error.code, error.subject]),
      ).toEqual([["migration_adopted_late", "people.applied_4_documents"]]);
    });
  });
});
