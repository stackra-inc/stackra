/**
 * Stackra file contract:
 * Purpose: unit tests of `addCatalogEntries`: the three PGlite peers of `stackra new service --data` added to a
 *          starter-shaped `catalogs.default` in key order with the file's comments kept (R2 of the 0.34.0 CLI test
 *          matrix, STA-3472), the top-level `catalog` spelling kept when the file uses it, a named catalog and the
 *          `stackra` one (at the running CLI's version), an entry already present in either spelling left alone, a
 *          non-catalog specifier ignored, an entry with no known version reported in `unknown`, the source
 *          returned unchanged when nothing is added, and a new entry placed in code-point order, as pnpm sorts,
 *          where `localeCompare` would place it elsewhere (STA-2869).
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-2869; STA-3462; STA-3472.
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { SERVICE_CATALOGS } from "#node/constants/service-catalogs.constant";
import { addCatalogEntries } from "#node/functions/add-catalog-entries.function";

/** The PGlite test peers a `--data` service and the model and migration scaffolds name. */
const PGLITE = {
  "@electric-sql/pglite": "catalog:",
  "@electric-sql/pglite-pgvector": "catalog:",
  "@mikro-orm/pglite": "catalog:",
};

/** The version the CLI ships for a default-catalog entry. */
const shipped = (name: string): string => SERVICE_CATALOGS["default"]?.[name] ?? "";

/** A starter-shaped workspace: the default catalog under `catalogs`, with comments. */
const STARTER = [
  "packages:",
  "  - services/*",
  "",
  "catalogMode: strict",
  "",
  "# Every version a member names lives here.",
  "catalogs:",
  "  stackra:",
  '    "@stackra/app": 0.34.0',
  "  default:",
  '    "@faker-js/faker": 10.6.0',
  "    zod: 4.6.7 # the schemas gen compiles",
  "",
].join("\n");

describe(addCatalogEntries, () => {
  it("adds the missing PGlite peers to catalogs.default, in key order, keeping comments", () => {
    const result = addCatalogEntries(STARTER, PGLITE, "0.34.1");
    expect(result.added).toEqual(
      Object.keys(PGLITE).map((name) => `${name}@${shipped(name)} (catalog default)`),
    );
    expect(result.unknown).toEqual([]);
    expect(result.content).toContain("# Every version a member names lives here.");
    expect(result.content).toContain("# the schemas gen compiles");
    expect(result.content).toContain("catalogMode: strict");
    const parsed = parse(result.content) as { catalogs: Record<string, Record<string, string>> };
    expect(Object.keys(parsed.catalogs["default"] ?? {})).toEqual([
      "@electric-sql/pglite",
      "@electric-sql/pglite-pgvector",
      "@faker-js/faker",
      "@mikro-orm/pglite",
      "zod",
    ]);
    // The versions are the ones the CLI ships for a fresh workspace, so both paths agree; zod keeps its own.
    expect(parsed.catalogs["default"]?.["@mikro-orm/pglite"]).toBe(shipped("@mikro-orm/pglite"));
    expect(parsed.catalogs["default"]?.["zod"]).toBe("4.6.7");
    expect(parsed.catalogs["stackra"]).toEqual({ "@stackra/app": "0.34.0" });
  });

  it("keeps to the top-level catalog spelling when the file uses it", () => {
    const result = addCatalogEntries(
      "packages:\n  - services/*\ncatalog:\n  zod: 4.6.7\n",
      { "@mikro-orm/pglite": "catalog:" },
      "0.34.1",
    );
    const parsed = parse(result.content) as Record<string, unknown>;
    expect(parsed["catalog"]).toEqual({
      "@mikro-orm/pglite": shipped("@mikro-orm/pglite"),
      zod: "4.6.7",
    });
    expect(parsed["catalogs"]).toBeUndefined();
  });

  it("creates the named catalogs it needs, the stackra one at the running CLI's version", () => {
    const result = addCatalogEntries(
      "packages: []\n",
      {
        "@stackra/queue": "catalog:stackra",
        vitest: "catalog:quality",
        typescript: "catalog:build",
      },
      "0.34.1",
    );
    const parsed = parse(result.content) as { catalogs: Record<string, Record<string, string>> };
    expect(parsed.catalogs).toEqual({
      stackra: { "@stackra/queue": "0.34.1" },
      quality: { vitest: SERVICE_CATALOGS["quality"]?.["vitest"] },
      build: { typescript: SERVICE_CATALOGS["build"]?.["typescript"] },
    });
  });

  it("leaves an entry already there in either spelling, whatever its version, and ignores other specifiers", () => {
    const pinned =
      'catalog:\n  zod: 3.0.0\ncatalogs:\n  default:\n    "@mikro-orm/pglite": 7.0.0\n';
    const result = addCatalogEntries(
      pinned,
      {
        zod: "catalog:",
        "@mikro-orm/pglite": "catalog:",
        "@stackra/app": "workspace:*",
        "encore.dev": "1.58.10",
      },
      "0.34.1",
    );
    expect(result).toEqual({ content: pinned, added: [], unknown: [] });
  });

  it("reports an entry with no known version and adds the rest", () => {
    const result = addCatalogEntries(
      "packages: []\n",
      { "left-pad": "catalog:", react: "catalog:ui", zod: "catalog:" },
      "0.34.1",
    );
    expect(result.unknown).toEqual(["left-pad (catalog:)", "react (catalog:ui)"]);
    expect(result.added).toEqual([`zod@${shipped("zod")} (catalog default)`]);
  });

  it("puts a new entry at its code-point place, where localeCompare would put it elsewhere", () => {
    // Code-point order puts every upper-case name before every lower-case one, so `zod` goes after `Zzz`;
    // `localeCompare` ignores case at first and would put `zod` first (STA-2869).
    const result = addCatalogEntries("catalog:\n  Zzz: 1.0.0\n", { zod: "catalog:" }, "0.34.1");
    const parsed = parse(result.content) as { catalog: Record<string, string> };
    expect(Object.keys(parsed.catalog)).toEqual(["Zzz", "zod"]);
  });
});
