/**
 * Stackra file contract:
 * Purpose: proves the stackra/mobile@0 line keeps the contract Runway's mobile job and an outside customer rely on:
 *          - the package is `@stackra/stackra-mobile`, public and MIT, major 0 in lockstep with `@stackra/*`, and its
 *            tarball holds every file the job reads or EAS builds (`app.json`, `capabilities.json`, `eas.json`, `src`,
 *            `assets`, the Babel and Metro configs) plus the member manifest the pack hook requires;
 *          - `app.json` has an `expo` block and names no app id, EAS project or owner (the runway entry sets them);
 *          - `eas.json` names the Play key file the store workflow writes (`.stackra/play-service-account.json`);
 *          - every capability flag is lower-case, and every native module and config plugin it names is a dependency;
 *          - every iOS permission prompt a capability can add has its Arabic wording in `locales/ar.json`, which
 *            `app.json` names, so an Arabic device never shows an English prompt;
 *          - the product-modules file sits where Runway writes it (`src/products/product-modules.ts`);
 *          - nothing in the line imports Figentra-only or paid code (`@figentra/*`, `@stackra-pro/*`, HeroUI Pro,
 *            `uniwind-pro`), so a customer installs it with no Figentra access.
 * Boundary: reads the line's own files from disk; runs no npm and no Expo.
 * Runtime: node (vitest)
 * Governing contract: ADR 0439 (decisions 1 to 3, 6); ADR 0481 (amendment of 2026-12-04); ADR 0469 (free
 *                     components); ADR 0024 (MIT).
 */
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

type Block = Record<string, unknown>;

/** The line's folder (vitest runs in the member). */
const ROOT = process.cwd();

/** A JSON file of the line. */
function json(file: string): Block {
  return JSON.parse(readFileSync(join(ROOT, file), "utf8")) as Block;
}

/** Every file under `dir`, relative to the line. */
function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? walk(path) : [path];
  });
}

const manifest = json("package.json");
const dependencies = Object.keys(manifest["dependencies"] as Block);

describe("the mobile line's package", () => {
  it("is the stackra/mobile line, public, MIT and major 0", () => {
    expect(manifest["name"]).toBe("@stackra/stackra-mobile");
    expect(manifest["private"]).toBe(false);
    expect(manifest["license"]).toBe("MIT");
    expect(manifest["publishConfig"]).toMatchObject({ access: "public" });
    expect(String(manifest["version"])).toMatch(/^0\.\d+\.\d+$/);
  });

  it("ships every file the mobile job reads and EAS builds", () => {
    const files = manifest["files"] as string[];
    for (const file of [
      "app.json",
      "assets",
      "babel.config.js",
      "capabilities.json",
      "eas.json",
      "locales",
      "metro.config.js",
      "src",
      "stackra.manifest.json",
    ]) {
      expect(files, file).toContain(file);
      expect(existsSync(join(ROOT, file)), file).toBe(true);
    }
  });
});

describe("the line's Expo and EAS config", () => {
  it("leaves the app's identity to the runway entry", () => {
    const expo = json("app.json")["expo"] as Block;
    expect(expo).toBeTypeOf("object");
    expect(expo["owner"]).toBeUndefined();
    expect((expo["ios"] as Block)["bundleIdentifier"]).toBeUndefined();
    expect((expo["android"] as Block)["package"]).toBeUndefined();
    expect((expo["extra"] as Block)["eas"]).toBeUndefined();
    expect(JSON.stringify(expo)).not.toMatch(/figentra/i);
  });

  it("names the Play key file the store workflow writes", () => {
    const submit = (json("eas.json")["submit"] as Block)["production"] as Block;
    expect((submit["android"] as Block)["serviceAccountKeyPath"]).toBe(
      "./.stackra/play-service-account.json",
    );
  });

  it("declares capability flags whose modules and plugins are dependencies", () => {
    const catalogue = json("capabilities.json");
    expect(Object.keys(catalogue).length).toBeGreaterThan(0);
    for (const [flag, capability] of Object.entries(catalogue)) {
      expect(flag).toMatch(/^[a-z][a-z0-9-]*$/);
      const { modules = [], plugins = [] } = capability as {
        modules?: string[];
        plugins?: (string | [string, unknown])[];
      };
      for (const name of [
        ...modules,
        ...plugins.map((plugin) => (typeof plugin === "string" ? plugin : plugin[0])),
      ])
        expect(dependencies, `${flag}: ${name}`).toContain(name);
    }
  });

  it("words every iOS permission prompt of the catalogue in Arabic", () => {
    const expo = json("app.json")["expo"] as Block;
    expect(expo["locales"]).toEqual({ ar: "./locales/ar.json" });
    const arabic = json("locales/ar.json");
    for (const [flag, capability] of Object.entries(json("capabilities.json"))) {
      const keys = ((capability as { ios?: { infoPlist?: string[] } }).ios?.infoPlist ?? []).filter(
        (key) => key.endsWith("UsageDescription"),
      );
      for (const key of keys) {
        expect(arabic[key], `${flag}: ${key}`).toBeTypeOf("string");
        // InfoPlist.strings expands no build setting, so a prompt cannot name the app with $(PRODUCT_NAME).
        expect(String(arabic[key]), `${flag}: ${key}`).not.toMatch(/\$\(/);
      }
    }
  });
});

describe("the line's source", () => {
  it("keeps the product-modules file where Runway writes it", () => {
    expect(existsSync(join(ROOT, "src/products/product-modules.ts"))).toBe(true);
    expect(readFileSync(join(ROOT, "src/products/product-modules.ts"), "utf8")).toMatch(
      /export const PRODUCT_MODULES/,
    );
  });

  it("imports no Figentra-only or paid code", () => {
    const forbidden =
      /from\s+["'](@figentra\/|@stackra-pro\/|@heroui-pro\/|heroui-native-pro|uniwind-pro)/;
    for (const file of walk("src").filter((path) => /\.(ts|tsx)$/.test(path)))
      expect(readFileSync(join(ROOT, file), "utf8"), file).not.toMatch(forbidden);
    for (const name of [...dependencies, ...Object.keys(manifest["devDependencies"] as Block)])
      expect(name).not.toMatch(
        /^(@figentra\/|@stackra-pro\/|@heroui-pro\/|heroui-native-pro|uniwind-pro)/,
      );
  });
});
