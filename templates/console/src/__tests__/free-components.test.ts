/**
 * Stackra file contract:
 * Purpose: the line's free-components gate: fails when any source file of the line imports, or its package.json
 *          depends on, HeroUI Pro (`@heroui-pro/*`) or a Stackra Pro package (`@stackra-pro/*`), or the import map
 *          shares one. A Stackra shell line uses the free set only, so Figentra's Pro licence never reaches an app.
 * Boundary: reads this package's files from disk (node fs inside vitest); changes nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0469 (decisions 1 and 2); ADR 0436 (amendment of 2026-12-04, decision 2).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SHARED_MODULES } from "#src/constants/shared-modules.constant";

/** The package root: two folders above this test. */
// Vitest runs in the package folder (templates/console); jsdom gives import.meta.url no file scheme.
const ROOT = process.cwd();

/** A paid component package name. */
const PAID = /(@heroui-pro\/|@stackra-pro\/|heroui-native-pro|uniwind-pro)/;

/** Every file under `dir`, skipping installs and build output. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (["node_modules", "dist", "coverage", ".turbo", "__tests__"].includes(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe("the console line's free-components gate", () => {
  it("imports no paid component in any source or config file", () => {
    const offenders = [
      ...filesUnder(join(ROOT, "src")),
      join(ROOT, "vite.config.ts"),
      join(ROOT, "index.html"),
    ]
      .filter((file) => PAID.test(readFileSync(file, "utf8")))
      .map((file) => file.slice(ROOT.length + 1));
    expect(offenders).toEqual([]);
  });

  it("depends on no paid component package", () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Record<
      string,
      Record<string, string> | undefined
    >;
    const names = [
      "dependencies",
      "devDependencies",
      "peerDependencies",
      "optionalDependencies",
    ].flatMap((field) => Object.keys(manifest[field] ?? {}));
    expect(names.filter((name) => PAID.test(name))).toEqual([]);
  });

  it("shares no paid component through the import map", () => {
    expect(SHARED_MODULES.filter((module) => PAID.test(module.specifier))).toEqual([]);
  });

  it("would catch one: the pattern matches the paid scopes", () => {
    // Guards the gate itself, so a typo in the pattern cannot make the three checks above pass vacuously.
    expect(
      ['import { Chart } from "@heroui-pro/react";', '"@stackra-pro/ui": "x"'].every((text) =>
        PAID.test(text),
      ),
    ).toBe(true);
  });
});
