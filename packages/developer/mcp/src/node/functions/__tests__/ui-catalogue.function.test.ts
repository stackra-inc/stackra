/**
 * Stackra file contract:
 * Purpose: unit tests of the UI catalogue readers behind `ui_search` and `ui_describe` (STA-3297):
 *          `locateUiCatalogue` resolves the index through a real `package.json` `exports` map (`./assets/*`; no
 *          `./package.json`, review M1) from the root, from a nested member (`packages/x/y`, `services/*`) and from the
 *          Stackra repository's folder, and refuses a package of another name or an index whose real path leaves the
 *          package; `readUiCatalogue` reads the rows; `readUiComponent` narrows by platform, parts and section, caps a
 *          long record into an outline with a note (review M7), and refuses a symbolic link or a path outside the
 *          folder (review L1).
 * Boundary: test only; throwaway folders in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: STA-3297 (ask 4); ADR 0022 (test placement).
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { UI_DESCRIBE_LIMIT } from "#node/constants/ui-describe-limit.constant";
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

/** The exports map @stackra/ui really has: no `./package.json`, assets through `./assets/*`. */
const EXPORTS = {
  ".": "./dist/index.mjs",
  "./react": "./dist/react.mjs",
  "./assets/*": "./assets/*",
};

/**
 * Writes a one-component @stackra/ui (with a real `package.json` and `exports`) into `pkg`, and returns its
 * catalogue folder. `props` makes the one part that many props long.
 */
function plant(pkg: string, name = "@stackra/ui", props = 1): string {
  const dir = join(pkg, "assets", "data", "catalogue");
  mkdirSync(join(dir, "components"), { recursive: true });
  writeFileSync(
    join(pkg, "package.json"),
    JSON.stringify({ name, version: "0.34.0", exports: EXPORTS }),
  );
  writeFileSync(
    join(dir, "index.json"),
    JSON.stringify({
      components: [
        { key: "free/button", slug: "button", name: "Button", file: "components/button.json" },
      ],
    }),
  );
  const part = (partName: string) => ({
    name: partName,
    props: Array.from({ length: props }, (_, index) => ({
      name: `prop${index}`,
      type: "string",
      required: false,
      description: "A long description of what this prop does. ".repeat(4),
      source: "stackra",
    })),
  });
  writeFileSync(
    join(dir, "components", "button.json"),
    JSON.stringify({
      key: "free/button",
      name: "Button",
      guidance: { what: "A button." },
      api: {
        react: { parts: [part("Button"), part("Button.Icon")] },
        native: { parts: [part("Button")] },
      },
    }),
  );
  return dir;
}

describe("locateUiCatalogue", () => {
  it("resolves the index through the package's exports from the root", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    expect(locateUiCatalogue(root)).toBe(realpathSync(dir));
  });

  it.each([
    ["a nested package", ["packages", "frontend", "web"]],
    ["a service", ["services", "api"]],
    ["an app", ["apps", "console"]],
  ])("resolves it from %s that installed it", (_where, member) => {
    const memberDir = join(root, ...member);
    mkdirSync(memberDir, { recursive: true });
    writeFileSync(join(memberDir, "package.json"), JSON.stringify({ name: "member" }));
    const dir = plant(join(memberDir, "node_modules", "@stackra", "ui"));
    expect(locateUiCatalogue(root)).toBe(realpathSync(dir));
  });

  it("finds the package folder of the Stackra repository", () => {
    const dir = plant(join(root, "packages", "design-system", "ui"));
    expect(locateUiCatalogue(root)).toBe(realpathSync(dir));
  });

  it("refuses a package of another name, and finds nothing when none ships a catalogue", () => {
    plant(join(root, "node_modules", "@stackra", "ui"), "@acme/ui");
    expect(locateUiCatalogue(root)).toBeUndefined();
    rmSync(join(root, "node_modules"), { recursive: true, force: true });
    mkdirSync(join(root, "node_modules", "@stackra", "ui"), { recursive: true });
    expect(locateUiCatalogue(root)).toBeUndefined();
  });

  it("refuses an index whose real path leaves the package", () => {
    // a catalogue outside any @stackra/ui package, linked into one
    const elsewhere = plant(join(root, "elsewhere"));
    rmSync(join(root, "elsewhere", "package.json"));
    const pkg = join(root, "node_modules", "@stackra", "ui");
    mkdirSync(join(pkg, "assets", "data"), { recursive: true });
    writeFileSync(
      join(pkg, "package.json"),
      JSON.stringify({ name: "@stackra/ui", exports: EXPORTS }),
    );
    symlinkSync(elsewhere, join(pkg, "assets", "data", "catalogue"));
    expect(locateUiCatalogue(root)).toBeUndefined();
  });
});

/** The one row of the catalogue in `dir`. */
const rowOf = (dir: string) => {
  const [row] = readUiCatalogue(dir);
  if (!row) throw new Error("no row");
  return row;
};

/** A tool result's JSON text as an object. */
const parse = (text: string) => JSON.parse(text) as Record<string, unknown>;

describe("readUiCatalogue and readUiComponent", () => {
  it("reads the rows and a record as compact JSON, narrowed by platform, parts and section", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    const row = rowOf(dir);
    const full = readUiComponent(dir, row);
    expect(full).not.toContain("\n");
    expect(Object.keys(parse(full)["api"] as object)).toEqual(["react", "native"]);
    expect(
      Object.keys(parse(readUiComponent(dir, row, { platform: "native" }))["api"] as object),
    ).toEqual(["native"]);
    const parts = parse(readUiComponent(dir, row, { platform: "react", parts: ["button.icon"] }));
    expect(
      (parts["api"] as { react: { parts: { name: string }[] } }).react.parts.map((p) => p.name),
    ).toEqual(["Button.Icon"]);
    expect(parse(readUiComponent(dir, row, { section: "summary" }))).toEqual({
      key: "free/button",
      name: "Button",
    });
    expect(Object.keys(parse(readUiComponent(dir, row, { section: "api" })))).toEqual([
      "key",
      "name",
      "api",
    ]);
  });

  it("answers a record over the limit with an outline of names and a note", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"), "@stackra/ui", 200);
    const text = readUiComponent(dir, rowOf(dir));
    expect(text.length).toBeLessThanOrEqual(UI_DESCRIBE_LIMIT + 400);
    const outline = parse(text);
    expect(String(outline["note"])).toContain("Truncated");
    expect((outline["outline"] as { react: { props: string[] }[] }).react[0]?.props).toHaveLength(
      200,
    );
  });

  it("refuses a record path that leaves the catalogue, or a symbolic link", () => {
    const dir = plant(join(root, "node_modules", "@stackra", "ui"));
    const row = rowOf(dir);
    expect(() => readUiComponent(dir, { ...row, file: "../../../package.json" })).toThrow();
    writeFileSync(join(root, "secret.json"), "{}");
    symlinkSync(join(root, "secret.json"), join(dir, "components", "linked.json"));
    expect(() => readUiComponent(dir, { ...row, file: "components/linked.json" })).toThrow(
      "not a catalogue file",
    );
  });

  it("reads an index without components as empty", () => {
    const dir = join(root, "catalogue");
    mkdirSync(dir);
    writeFileSync(join(dir, "index.json"), "{}");
    expect(readUiCatalogue(dir)).toEqual([]);
  });
});
