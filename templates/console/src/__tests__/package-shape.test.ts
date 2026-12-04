/**
 * Stackra file contract:
 * Purpose: proves the line is published the way ADR 0481 says: `@stackra/stackra-console` (the line `stackra/console`),
 *          public, MIT, its tarball holding `dist/` and the committed `stackra.manifest.json` (npm adds the package
 *          file, README and LICENSE), built on `prepack`, its version in lockstep with the `@stackra/*` group (no own
 *          major), and exporting `dist/shell.json` and `dist/import-map.json` so a CLI can find the installed line.
 *          The workspace pack hook (`.pnpmfile.mjs`) refuses a Stackra package without its manifest on disk and in
 *          `files`, so both are pinned here.
 * Boundary: reads package.json and checks that stackra.manifest.json exists on disk; runs no npm.
 * Runtime: node (vitest)
 * Governing contract: ADR 0481 (decisions 1 and 2, amendment of 2026-12-04); ADR 0453 (decision 18: one version);
 *                     ADR 0024 (MIT).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** This package's manifest. */
const manifest = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as Record<
  string,
  unknown
>;

describe("the console line's package", () => {
  it("is the stackra/console line, public and MIT", () => {
    expect(manifest["name"]).toBe("@stackra/stackra-console");
    expect(manifest["private"]).toBe(false);
    expect(manifest["license"]).toBe("MIT");
    expect(manifest["publishConfig"]).toMatchObject({ access: "public" });
  });

  it("ships dist and its member manifest, built on prepack, and exports the shell manifest", () => {
    // The pack hook needs the gen manifest committed and listed (STA-1362); a host's gen reads it in node_modules.
    expect(manifest["files"]).toEqual(["dist", "stackra.manifest.json"]);
    expect(existsSync(join(process.cwd(), "stackra.manifest.json"))).toBe(true);
    expect((manifest["scripts"] as Record<string, string>)["prepack"]).toMatch(/vite build/);
    expect(manifest["exports"]).toMatchObject({
      "./shell.json": "./dist/shell.json",
      "./import-map.json": "./dist/import-map.json",
      "./package.json": "./package.json",
    });
  });

  it("moves in lockstep with @stackra/*: major 0 until core's 1.0", () => {
    expect(String(manifest["version"])).toMatch(/^0\.\d+\.\d+$/);
  });
});
