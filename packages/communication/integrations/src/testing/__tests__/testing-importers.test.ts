/**
 * Stackra file contract:
 * Purpose: the guard that keeps `@stackra/integrations/testing` out of production: no source file in the repository
 *          imports it unless it is a test, a fixture, another package's `testing/` entry or an owner-run script
 *          (final check F-L2: `testSpeechGrant` lives there and skips the speech facts).
 * Boundary: test only; reads `packages/<category>/<package>/src` and `apps/<app>/src` from the repository root with
 *           node:fs, skipping `node_modules` and build output.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (decision 3); ADR 0538 (phase 3 amendment, F-L2).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

const ROOT = fileURLToPath(new URL("../../../../../../", import.meta.url));
const ENTRY = /from\s+["']@stackra\/integrations\/testing["']/;
const ALLOWED = /\/(?:__tests__|testing|scripts|fixtures)\/|\.(?:test|spec|stories)\.tsx?$/;
const SKIPPED = new Set(["node_modules", "dist", ".turbo", ".stackra"]);

/** Every TypeScript file below `dir`. */
function sourcesOf(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourcesOf(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The `src` folder of every package and app. */
function sourceRoots(): string[] {
  const packages = readdirSync(join(ROOT, "packages"), { withFileTypes: true })
    .filter((category) => category.isDirectory())
    .flatMap((category) =>
      readdirSync(join(ROOT, "packages", category.name)).map((name) =>
        join(ROOT, "packages", category.name, name, "src"),
      ),
    );
  const apps = readdirSync(join(ROOT, "apps")).map((name) => join(ROOT, "apps", name, "src"));
  return [...packages, ...apps].filter((dir) => existsSync(dir));
}

describe("@stackra/integrations/testing importers", () => {
  it("are tests, fixtures, testing entries or owner-run scripts only", () => {
    const files = sourceRoots().flatMap(sourcesOf);
    expect(files.length).toBeGreaterThan(1000);
    const production = files.filter(
      (file) => !ALLOWED.test(file) && ENTRY.test(readFileSync(file, "utf8")),
    );
    expect(production.map((file) => file.slice(ROOT.length))).toEqual([]);
  });
});
