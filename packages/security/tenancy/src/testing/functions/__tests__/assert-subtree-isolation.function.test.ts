/**
 * Stackra file contract:
 * Purpose: unit tests of `assertSubtreeIsolation`: a forced table with the restrictive subtree policy passes; a missing
 *          table, unforced row security, a missing, permissive or foreign-setting policy each fail, named in one error.
 * Boundary: test only; the database is a stand-in whose `execute` answers catalogue rows by table name.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0239 (amendment of 2026-12-09, STA-3980).
 */
import type { Database } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { assertSubtreeIsolation } from "#testing/functions/assert-subtree-isolation.function";

/** The qual `t.belongsToScope()` compiles to, abridged. */
const SUBTREE =
  "((NULLIF(current_setting('app.scope_paths'::text, true), ''::text) IS NULL) OR ...)";

/** A database whose catalogue answers `rows` by table name. */
function catalogue(rows: Record<string, object | undefined>): Database {
  return {
    em: () => ({
      execute: (_sql: string, params: readonly string[]) =>
        Promise.resolve(rows[params[2] ?? ""] === undefined ? [] : [rows[params[2] ?? ""]]),
    }),
  } as unknown as Database;
}

describe(assertSubtreeIsolation, () => {
  it("passes a forced table with the restrictive subtree policy", async () => {
    const database = catalogue({ shifts: { forced: true, permissive: false, qual: SUBTREE } });
    await expect(assertSubtreeIsolation(database, ["rota.shifts"])).resolves.toBeUndefined();
  });

  it("names every gap in one error", async () => {
    const database = catalogue({
      unforced: { forced: false, permissive: false, qual: SUBTREE },
      bare: { forced: true, permissive: null, qual: null },
      wide: { forced: true, permissive: true, qual: SUBTREE },
      other: { forced: true, permissive: false, qual: "(tenant_id = 'x')" },
    });
    const run = assertSubtreeIsolation(database, [
      "rota.gone",
      "rota.unforced",
      "rota.bare",
      "rota.wide",
      "rota.other",
    ]);
    await expect(run).rejects.toThrow(/rota\.gone: no such table/);
    await expect(run).rejects.toThrow(/rota\.unforced: row-level security is not forced/);
    await expect(run).rejects.toThrow(/rota\.bare: no pol_bare_scope_path policy/);
    await expect(run).rejects.toThrow(/rota\.wide: .* is permissive/);
    await expect(run).rejects.toThrow(/rota\.other: .* does not read app\.scope_paths/);
  });
});
