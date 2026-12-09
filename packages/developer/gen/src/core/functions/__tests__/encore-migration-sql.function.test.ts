/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreMigrationSql`: an online step's Encore copy loses its marker and every `concurrently`,
 *          and a transactional step is returned byte for byte; a role is created only when missing, and the
 *          system-access role is granted to the migrating role only when it cannot already act as it, and revoked
 *          only when it granted it to itself (R3b-M1, STA-3273).
 * Boundary: test only; files are built with `emitMigrations`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (the amendment of 2026-11-10).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitMigrations } from "#core/functions/emit-migrations.function";
import { encoreMigrationSql } from "#core/functions/encore-migration-sql.function";
import type { MigrationUnit } from "#core/types/migration-unit.type";

const UNIT: MigrationUnit = {
  id: "database.0006_add_isolation_scope",
  owner: "package",
  file: "@stackra/database/src/node/database/migrations/0006-add-isolation-scope.migration.ts",
  after: [],
  steps: [
    {
      sql: [
        'alter table "database"."projection_rows" add column "isolation_scope_id" varchar(33) null',
      ],
      transactional: true,
      inverse: ['alter table "database"."projection_rows" drop column "isolation_scope_id"'],
    },
    {
      sql: [
        'create index concurrently "idx_projection_rows_isolation_scope_id" on "database"."projection_rows" ("isolation_scope_id")',
      ],
      transactional: false,
      inverse: [
        'drop index concurrently if exists "database"."idx_projection_rows_isolation_scope_id"',
      ],
    },
    {
      sql: ['CREATE UNIQUE INDEX CONCURRENTLY "u" ON "a" ("b")', 'REINDEX INDEX CONCURRENTLY "u"'],
      transactional: false,
      inverse: false,
    },
  ],
};

const files = emitMigrations([UNIT]);
const content = (suffix: string): string =>
  files.find((file) => file.path.endsWith(suffix))?.content ?? "";

describe("encoreMigrationSql", () => {
  it("writes an online step's index build in its plain form, without the marker Encore cannot honour", () => {
    const up = encoreMigrationSql(content("_2.up.sql"));
    expect(up).toContain(
      'create index "idx_projection_rows_isolation_scope_id" on "database"."projection_rows" ("isolation_scope_id");',
    );
    expect(up).not.toMatch(/concurrently/i);
    expect(up).not.toContain("-- stackra:transactional=false");
    expect(up.startsWith("-- Encore runs this file in one transaction")).toBe(true);
  });

  it("does the same for the inverse and for every concurrent statement, in any case", () => {
    expect(encoreMigrationSql(content("_2.down.sql"))).toContain(
      'drop index if exists "database"."idx_projection_rows_isolation_scope_id";',
    );
    const third = encoreMigrationSql(content("_3.up.sql"));
    expect(third).toContain('CREATE UNIQUE INDEX "u" ON "a" ("b");');
    expect(third).toContain('REINDEX INDEX "u";');
  });

  it("returns a transactional step as it is", () => {
    for (const suffix of ["_1.up.sql", "_1.down.sql"])
      expect(encoreMigrationSql(content(suffix))).toBe(content(suffix));
  });

  it("lets a role another database of the app created at the same moment pass (STA-2932)", () => {
    const role = [
      "do $$",
      "begin",
      '  create role "stackra_system_access" nologin nobypassrls;',
      "exception when duplicate_object then null;",
      "end",
      "$$;",
      "",
    ].join("\n");
    const copy = encoreMigrationSql(role);
    expect(copy).toContain("exception when duplicate_object or unique_violation then null;");
    expect(copy).not.toMatch(/duplicate_object then null;/);
    expect(copy.replace(/ -- [^\n]*/, "")).toBe(
      role
        .replace("duplicate_object then", "duplicate_object or unique_violation then")
        .replace(
          '  create role "stackra_system_access" nologin nobypassrls;',
          [
            "  if not exists (select from pg_roles where rolname = 'stackra_system_access') then",
            '    create role "stackra_system_access" nologin nobypassrls;',
            "  end if;",
          ].join("\n"),
        ),
    );
    // An online step keeps both rewrites.
    expect(encoreMigrationSql(`-- stackra:transactional=false\n${role}`)).toContain(
      "or unique_violation",
    );
  });

  it("creates a role only when pg_roles lacks it, so the migrating role needs no CREATEROLE (R3b-M1)", () => {
    const role = [
      "do $$",
      "begin",
      '  create role "stackra_system_access" nologin nobypassrls;',
      "exception when duplicate_object then null;",
      "end",
      "$$;",
      "",
    ].join("\n");
    expect(encoreMigrationSql(role)).toContain(
      [
        "  if not exists (select from pg_roles where rolname = 'stackra_system_access') then",
        '    create role "stackra_system_access" nologin nobypassrls;',
        "  end if;",
      ].join("\n"),
    );
  });

  it("grants the system-access role only without SET, and revokes only its own grant (R3b-M1)", () => {
    const steps = [
      'grant "stackra_system_access" to current_user;',
      'alter function "queue"."reserve_job"(varchar, timestamptz) owner to "stackra_system_access";',
      'revoke "stackra_system_access" from current_user;',
      "",
    ].join("\n");
    const copy = encoreMigrationSql(steps);
    expect(copy).not.toMatch(/^grant "stackra_system_access" to current_user;$/m);
    expect(copy).not.toMatch(/^revoke "stackra_system_access" from current_user;$/m);
    expect(copy).toContain(
      "if not pg_has_role(current_user, 'stackra_system_access', 'SET') then grant \"stackra_system_access\" to current_user;",
    );
    expect(copy).toContain(
      "elsif not pg_has_role(current_user, 'stackra_system_access', 'MEMBER') then grant",
    );
    expect(copy).toContain(
      "where r.rolname = 'stackra_system_access' and self.rolname = current_user) then",
    );
    expect(copy).toContain('    revoke "stackra_system_access" from current_user;');
    // The EXECUTE grant is made as the function's owner, then the role is reset.
    expect(
      encoreMigrationSql(
        'grant execute on function "queue"."reserve_job"(varchar, timestamptz) to current_user;\n',
      ),
    ).toContain(
      [
        "do $execute$ declare me text := current_user; owner text; begin",
        `  select pg_get_userbyid(proowner) into owner from pg_proc where oid = '"queue"."reserve_job"(varchar, timestamptz)'::regprocedure;`,
        "  if owner <> me and pg_has_role(me, owner, 'MEMBER') then execute format('set role %I', owner); end if;",
        `  execute format('grant execute on function "queue"."reserve_job"(varchar, timestamptz) to %I', me);`,
        "  reset role;",
        "end $execute$;",
      ].join("\n"),
    );
    // The owner change between them is kept as it is.
    expect(copy).toContain(
      'alter function "queue"."reserve_job"(varchar, timestamptz) owner to "stackra_system_access";',
    );
  });
});
