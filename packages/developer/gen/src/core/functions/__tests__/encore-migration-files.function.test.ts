/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreMigrationFiles`: each compiled file is copied under the service's Encore folder, an
 *          online step in its plain form, a file of an adopted history (STA-2936) unchanged even when it reads like an
 *          online step, and nothing outside `.stackra/migrations` is copied.
 * Boundary: test only; files are built inline.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (amendments of 2026-11-10 and 2026-11-30); STA-2936.
 */
import { describe, expect, it } from "@stackra/testing";

import { encoreMigrationFiles } from "#core/functions/encore-migration-files.function";

/** An online step as `emitMigrations` writes one. */
const ONLINE = '-- stackra:transactional=false\ncreate index concurrently "i" on "a" ("b");\n';

describe(encoreMigrationFiles, () => {
  const files = [
    { path: ".stackra/migrations/1_people.up.sql", content: ONLINE },
    { path: ".stackra/migrations/0002_search_0001_index.up.sql", content: ONLINE },
    { path: ".stackra/gen/blueprint.ts", content: "export {};\n" },
  ];

  it("copies an adopted file unchanged and a compiled online step in its plain form, under the Encore folder", () => {
    const copies = encoreMigrationFiles(files, "stackra-encore/people", [
      ".stackra/migrations/1_people.up.sql",
    ]);
    expect(copies.map((file) => file.path)).toEqual([
      "stackra-encore/people/migrations/1_people.up.sql",
      "stackra-encore/people/migrations/0002_search_0001_index.up.sql",
    ]);
    expect(copies[0]?.content).toBe(ONLINE);
    expect(copies[1]?.content).not.toContain("concurrently");
  });

  it("treats every file as compiled when nothing is adopted", () => {
    expect(
      encoreMigrationFiles(files, "stackra-encore/people").every(
        (file) => !file.content.includes("concurrently"),
      ),
    ).toBe(true);
  });
});
