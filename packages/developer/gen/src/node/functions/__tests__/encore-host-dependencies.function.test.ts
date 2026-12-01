/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreHostDependencies`: a member whose runtime dependencies the Encore app's package.json
 *          declares passes; a missing one (or an app without a package.json) is `encore_host_dependency_missing`,
 *          naming each package and the specifier to copy, sorted.
 * Boundary: test only; writes small trees under `<gen>/.cache/encore-host-dependencies/` (gitignored).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-11-30); STA-2932.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { encoreHostDependencies } from "#node/functions/encore-host-dependencies.function";

/** The gen package root. */
const GEN_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

/** Counts the trees this process wrote, so tests never share a folder. */
let written = 0;

/** An app `services` with the member `services/sales`; the app's package.json only when `host` is given. */
function app(host: Readonly<Record<string, string>> | undefined): string {
  written += 1;
  const folder = join(GEN_ROOT, ".cache", "encore-host-dependencies", `${process.pid}-${written}`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, "sales"), { recursive: true });
  const dependencies = {
    "encore.dev": "1.58.8",
    "@stackra/app": "catalog:stackra",
    zod: "catalog:",
  };
  writeFileSync(
    join(folder, "sales", "package.json"),
    JSON.stringify({ name: "@acme/sales", dependencies }),
  );
  if (host !== undefined)
    writeFileSync(
      join(folder, "package.json"),
      JSON.stringify({ name: "@acme/services", dependencies: host }),
    );
  return folder;
}

describe("encoreHostDependencies", () => {
  it("passes a member whose runtime dependencies the app declares, whatever the versions", () => {
    const host = app({
      "encore.dev": "1.58.8",
      "@stackra/app": "0.33.1",
      zod: "4.0.0",
      other: "1.0.0",
    });
    expect(encoreHostDependencies(join(host, "sales"), host)).toEqual([]);
  });

  it("refuses the ones the app does not declare, and an app without a package.json", () => {
    const host = app({ "encore.dev": "1.58.8" });
    const errors = encoreHostDependencies(join(host, "sales"), host);
    expect(errors.map((error) => [error.code, error.file, error.subject])).toEqual([
      ["encore_host_dependency_missing", "../package.json", "@stackra/app, zod"],
    ]);
    expect(errors[0]?.fix).toContain('"@stackra/app": "catalog:stackra", "zod": "catalog:"');
    const bare = app(undefined);
    expect(encoreHostDependencies(join(bare, "sales"), bare)[0]?.subject).toBe(
      "@stackra/app, encore.dev, zod",
    );
  });
});
