/**
 * Stackra file contract:
 * Purpose: unit tests of the UI catalogue readers behind `ui_search` and `ui_describe` (STA-3297): `locateUiCatalogue`
 *          finds the catalogue in the root `node_modules`, in the Stackra repository's package folder, or in an app
 *          that installed @stackra/ui, and nothing when none ships one; `readUiCatalogue` reads the index rows; and
 *          `readUiComponent` reads a record, narrows its API to a platform and refuses a path outside the folder.
 * Boundary: test only; throwaway folders in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: STA-3297 (ask 4); ADR 0022 (test placement).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { locateUiCatalogue } from "#node/functions/locate-ui-catalogue.function";
import { readUiCatalogue } from "#node/functions/read-ui-catalogue.function";
import { readUiComponent } from "#node/functions/read-ui-component.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-ui-catalogue-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes a one-component catalogue into the package folder `pkg` and returns the catalogue folder. */
function plant(pkg: string): string {
  const dir = join(pkg, "assets", "data", "catalogue");
  mkdirSync(join(dir, "components"), { recursive: true });
  writeFileSync(
    join(dir, "index.json"),
    JSON.stringify({
      components: [
        { key: "free/button", slug: "button", name: "Button", file: "components/button.json" },
      ],
    }),
  );
  writeFileSync(
    join(dir, "components", "button.json"),
    JSON.stringify({ key: "free/button", api: { react: { parts: [] }, native: { parts: [] } } }),
  );
  return dir;
}

describe("locateUiCatalogue", () => {
  it("finds the catalogue in the root node_modules", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    expect(locateUiCatalogue(root)).toBe(dir);
  });

  it("finds the package folder of the Stackra repository", () => {
    const dir = plant(join(root, "packages", "design-system", "ui"));
    expect(locateUiCatalogue(root)).toBe(dir);
  });

  it("finds an app's own install", () => {
    const dir = plant(join(root, "apps", "web", "node_modules", "@stackra", "ui"));
    expect(locateUiCatalogue(root)).toBe(dir);
  });

  it("finds nothing when no @stackra/ui ships a catalogue", () => {
    mkdirSync(join(root, "node_modules", "@stackra", "ui"), { recursive: true });
    expect(locateUiCatalogue(root)).toBeUndefined();
  });
});

describe("readUiCatalogue and readUiComponent", () => {
  it("reads the rows and a record, narrowed to one platform on request", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    const [row] = readUiCatalogue(dir);
    expect(row?.name).toBe("Button");
    if (!row) throw new Error("no row");
    expect(Object.keys(readUiComponent(dir, row).api as object)).toEqual(["react", "native"]);
    expect(Object.keys(readUiComponent(dir, row, "native").api as object)).toEqual(["native"]);
  });

  it("refuses a record path that leaves the catalogue", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    const [row] = readUiCatalogue(dir);
    if (!row) throw new Error("no row");
    expect(() => readUiComponent(dir, { ...row, file: "../../../package.json" })).toThrow(
      "outside the catalogue",
    );
  });

  it("reads an index without components as empty", () => {
    const dir = join(root, "catalogue");
    mkdirSync(dir);
    writeFileSync(join(dir, "index.json"), "{}");
    expect(readUiCatalogue(dir)).toEqual([]);
  });
});
