/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEncoreService`, `catalogEncoreVersion` and `pathsOfImports`: a service passes with the
 *          catalog's literal `encore.dev` and tsconfig `paths` holding each `imports` key's first target; `catalog:`,
 *          another version, a missing, stale or full-array block is a finding; `checkMember` leaves the service's
 *          `encore.dev` literal to this rule.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09); ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { catalogEncoreVersion } from "#node/functions/catalog-encore-version.function";
import { checkEncoreService } from "#node/functions/check-encore-service.function";
import { checkMember } from "#node/functions/check-member.function";
import { encoreReferenceVersion } from "#node/functions/encore-reference-version.function";
import { pathsOfImports } from "#node/functions/paths-of-imports.function";

const imports = { "#src/*": ["./src/*", "./src/*.ts"], "#stackra/*": "./.stackra/gen/*" };
const tsconfig = {
  compilerOptions: {
    paths: { "#stackra/*": ["./.stackra/gen/*"], "#src/*": ["./src/*"] },
  },
};
const pkg = { name: "@figentra/service-x", imports, dependencies: { "encore.dev": "1.58.8" } };

describe("checkEncoreService", () => {
  it("passes the catalog literal and paths with each imports key's first target", () => {
    expect(pathsOfImports(imports)).toEqual({
      "#src/*": ["./src/*"],
      "#stackra/*": ["./.stackra/gen/*"],
    });
    expect(pathsOfImports({ "#x": [], "#y": { node: "./y.js" } })).toEqual({});
    expect(checkEncoreService({ pkg, tsconfig, catalogEncore: "1.58.8" })).toEqual([]);
  });

  it("accepts Encore's own ~encore/* path beside the imports, exactly as Encore writes it (STA-2934)", () => {
    const withEncore = {
      compilerOptions: {
        paths: { ...tsconfig.compilerOptions.paths, "~encore/*": ["./encore.gen/*"] },
      },
    };
    expect(checkEncoreService({ pkg, tsconfig: withEncore, catalogEncore: "1.58.8" })).toEqual([]);
    const elsewhere = {
      compilerOptions: { paths: { ...tsconfig.compilerOptions.paths, "~encore/*": ["./gen/*"] } },
    };
    expect(checkEncoreService({ pkg, tsconfig: elsewhere, catalogEncore: "1.58.8" })).toEqual([
      expect.stringContaining("with its first target"),
    ]);
  });

  it("refuses the full target array, which Encore does not read past its first entry", () => {
    const full = {
      compilerOptions: {
        paths: { ...tsconfig.compilerOptions.paths, "#src/*": ["./src/*", "./src/*.ts"] },
      },
    };
    expect(checkEncoreService({ pkg, tsconfig: full, catalogEncore: "1.58.8" })).toEqual([
      expect.stringContaining("with its first target"),
    ]);
  });

  it("refuses catalog:, another version and a stale paths block", () => {
    const catalogPin = { ...pkg, dependencies: { "encore.dev": "catalog:" } };
    expect(checkEncoreService({ pkg: catalogPin, tsconfig, catalogEncore: "1.58.8" })).toHaveLength(
      1,
    );
    expect(checkEncoreService({ pkg, tsconfig, catalogEncore: "1.59.0" })).toHaveLength(1);
    expect(checkEncoreService({ pkg, catalogEncore: "1.58.8" })).toHaveLength(1);
    const stale = { compilerOptions: { paths: {} } };
    expect(checkEncoreService({ pkg, tsconfig: stale, catalogEncore: "1.58.8" })).toHaveLength(1);
    // TypeScript 7 refuses baseUrl (TS5102), so it is refused here, the paths still being right
    const based = { compilerOptions: { ...tsconfig.compilerOptions, baseUrl: "." } };
    expect(checkEncoreService({ pkg, tsconfig: based, catalogEncore: "1.58.8" })).toEqual([
      expect.stringContaining("compilerOptions.baseUrl must go"),
    ]);
  });

  it("reads the reference version from the root package.json first, then the default catalog", () => {
    const catalog = "catalog:\n  encore.dev: 1.0.0\n";
    expect(encoreReferenceVersion('{ "stackra": { "encore": "1.58.8" } }', catalog)).toBe("1.58.8");
    expect(encoreReferenceVersion('{ "name": "x" }', catalog)).toBe("1.0.0");
    expect(encoreReferenceVersion(undefined, undefined)).toBeUndefined();
  });

  it("reads the default catalog, and checkMember leaves a service's encore.dev to it", () => {
    expect(catalogEncoreVersion("catalog:\n  encore.dev: 1.58.8\n")).toBe("1.58.8");
    expect(catalogEncoreVersion("catalogs:\n  x:\n    encore.dev: 1.0.0\n")).toBeUndefined();
    // pnpm's other spelling of the default catalog, as a generated workspace file writes it (INVOICING)
    expect(catalogEncoreVersion("catalogs:\n  default:\n    encore.dev: 1.58.8\n")).toBe("1.58.8");
    // the top-level form wins when a file has both
    expect(
      catalogEncoreVersion(
        "catalog:\n  encore.dev: 1.58.8\ncatalogs:\n  default:\n    encore.dev: 1.0.0\n",
      ),
    ).toBe("1.58.8");
    const member = {
      dir: "services/x",
      pkg: { name: "@figentra/service-x", dependencies: { "encore.dev": "1.58.8" } },
      turbo: { extends: ["//"], tags: ["tier:service"] },
      tsconfig: { extends: "@stackra/typescript-config/node" },
    };
    expect(checkMember(member)).toEqual([]);
    const app = { ...member, dir: "apps/x", turbo: { extends: ["//"], tags: ["tier:app"] } };
    expect(checkMember({ ...app, pkg: { ...member.pkg, name: "@figentra/x" } }).join()).toContain(
      "encore.dev",
    );
  });
});
