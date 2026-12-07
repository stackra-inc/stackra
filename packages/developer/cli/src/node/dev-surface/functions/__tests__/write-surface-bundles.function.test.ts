/**
 * Stackra file contract:
 * Purpose: unit tests of `writeSurfaceBundles`: at a workspace root whose root runway turns the console on with
 *          `stackra/console@0`, gen writes the console bundle from the services' committed manifests into
 *          `.stackra/surfaces/console/`, reports it current on the next run, leaves a surface on a product's line
 *          alone, writes nothing under `--check`, removes the files of what is gone, and returns a refused bundle's
 *          errors; a surface on `stackra/landing@0` gets its `content` folder's seed pages and no resources, and a
 *          content file that is not JSON refuses it (STA-3668).
 * Boundary: test only; writes a small workspace into a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (decision 3); ADR 0436 (amendments of 2026-12-04 and
 *                     2026-12-08).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { writeSurfaceBundles } from "#node/dev-surface/functions/write-surface-bundles.function";

const RUNWAY = `product:
  key: acme
surfaces:
  console:
    shell: stackra/console@0
    delivery: static
  shop:
    shell: os/console@3
    packages:
      - "@acme/shop-ui"
`;

/** The example service's committed manifest: one resource whose list its browse query serves. */
const MANIFEST = {
  member: "notes",
  package: "@acme/service-notes",
  version: "0.1.0",
  ui: {
    resources: {
      "notes.note": {
        module: "notes",
        class: "NoteResource",
        from: "@acme/service-notes/node",
        options: { area: "admin", operations: { list: "notes.note.browse@1" } },
      },
    },
  },
  actions: [
    {
      key: "notes.note.browse@1",
      kind: "query",
      module: "notes",
      class: "BrowseNotesQuery",
      permission: "notes.note.read",
      risk: "L0",
      endpoint: { method: "GET", path: "/notes" },
    },
  ],
};

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-surface-bundle-"));
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  writeFileSync(join(root, "runway.yaml"), RUNWAY);
  mkdirSync(join(root, "services", "notes"), { recursive: true });
  writeFileSync(
    join(root, "services", "notes", "package.json"),
    '{ "name": "@acme/service-notes" }\n',
  );
  writeFileSync(
    join(root, "services", "notes", "stackra.manifest.json"),
    `${JSON.stringify(MANIFEST, null, 2)}\n`,
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("writeSurfaceBundles", () => {
  it("writes the console bundle of a Stackra line from the services' manifests, then reports it current", () => {
    const first = writeSurfaceBundles(root, false);
    expect(first.errors).toEqual([]);
    expect(first.files).toEqual([
      { file: ".stackra/surfaces/console/bundle-entry.ts", status: "written" },
      { file: ".stackra/surfaces/console/clients/notes.ts", status: "written" },
      { file: ".stackra/surfaces/console/resources.ts", status: "written" },
    ]);
    const resources = readFileSync(join(root, ".stackra/surfaces/console/resources.ts"), "utf8");
    expect(resources).toContain('import { BrowseNotesQuery } from "./clients/notes";');
    // The surface on the OS line is built by Runway from its packages, not here.
    expect(existsSync(join(root, ".stackra/surfaces/shop"))).toBe(false);
    expect(writeSurfaceBundles(root, false).files.map((entry) => entry.status)).toEqual([
      "current",
      "current",
      "current",
    ]);
  });

  it("removes the files of a resource or service that is gone, and a surface no longer on a Stackra line", () => {
    writeSurfaceBundles(root, false);
    rmSync(join(root, "services", "notes"), { recursive: true });
    const after = writeSurfaceBundles(root, false);
    expect(after.files).toEqual([
      { file: ".stackra/surfaces/console/bundle-entry.ts", status: "written" },
      { file: ".stackra/surfaces/console/clients/notes.ts", status: "removed" },
      { file: ".stackra/surfaces/console/resources.ts", status: "removed" },
    ]);
    expect(existsSync(join(root, ".stackra/surfaces/console/resources.ts"))).toBe(false);
    // The console moves to a product's line: gen's files there go, nothing else is touched.
    writeFileSync(join(root, ".stackra/surfaces/console/dev-surface.json"), "{}\n");
    writeFileSync(join(root, "runway.yaml"), "surfaces:\n  console:\n    shell: os/console@3\n");
    expect(writeSurfaceBundles(root, false).files).toEqual([
      { file: ".stackra/surfaces/console/bundle-entry.ts", status: "removed" },
    ]);
    expect(existsSync(join(root, ".stackra/surfaces/console/dev-surface.json"))).toBe(true);
  });

  it("writes nothing under --check: the bundle is build output, never committed", () => {
    expect(writeSurfaceBundles(root, true)).toEqual({ files: [], errors: [] });
    expect(existsSync(join(root, ".stackra"))).toBe(false);
  });

  it("returns the errors of a bundle gen refuses and writes nothing", () => {
    mkdirSync(join(root, "services", "twin"), { recursive: true });
    writeFileSync(
      join(root, "services", "twin", "package.json"),
      '{ "name": "@acme/service-twin" }\n',
    );
    const twin = {
      ...MANIFEST,
      member: "twin",
      package: "@acme/service-twin",
      ui: {
        resources: {
          "notes.note": { ...MANIFEST.ui.resources["notes.note"], class: "OtherNoteResource" },
        },
      },
    };
    writeFileSync(join(root, "services", "twin", "stackra.manifest.json"), JSON.stringify(twin));
    const result = writeSurfaceBundles(root, false);
    expect(result.files).toEqual([]);
    expect(result.errors.join("\n")).toMatch(/resource_duplicate/);
    expect(existsSync(join(root, ".stackra"))).toBe(false);
  });

  it("does nothing at a root without a runway or without a Stackra surface", () => {
    writeFileSync(join(root, "runway.yaml"), "surfaces:\n  shop:\n    shell: os/console@3\n");
    expect(writeSurfaceBundles(root, false)).toEqual({ files: [], errors: [] });
    rmSync(join(root, "runway.yaml"));
    expect(writeSurfaceBundles(root, false)).toEqual({ files: [], errors: [] });
  });

  it("writes a landing bundle from the content folder's seed pages, with no resources", () => {
    writeFileSync(
      join(root, "runway.yaml"),
      `${RUNWAY}  landing:\n    shell: stackra/landing@0\n    content: assets/landing\n`,
    );
    mkdirSync(join(root, "assets", "landing"), { recursive: true });
    writeFileSync(join(root, "assets", "landing", "index.json"), '{ "type": "statement" }\n');
    writeFileSync(join(root, "assets", "landing", "About.json"), '{ "type": "chapter-title" }\n');
    const { files, errors } = writeSurfaceBundles(root, false);
    expect(errors).toEqual([]);
    expect(files.map(({ file }) => file)).toContain(".stackra/surfaces/landing/bundle-entry.ts");
    const entry = readFileSync(join(root, ".stackra/surfaces/landing/bundle-entry.ts"), "utf8");
    expect(entry).toContain('{ path: "/", document: {"type":"statement"} }');
    expect(entry).toContain('{ path: "/about", document: {"type":"chapter-title"} }');
    expect(entry).not.toContain("resourceTrees");
    expect(existsSync(join(root, ".stackra/surfaces/landing/resources.ts"))).toBe(false);
  });

  it("refuses a landing surface whose content file is not JSON, and writes nothing for it", () => {
    writeFileSync(
      join(root, "runway.yaml"),
      `${RUNWAY}  landing:\n    shell: stackra/landing@0\n    content: assets/landing\n`,
    );
    mkdirSync(join(root, "assets", "landing"), { recursive: true });
    writeFileSync(join(root, "assets", "landing", "index.json"), "not json\n");
    const { errors } = writeSurfaceBundles(root, false);
    expect(errors).toEqual([
      "assets/landing/index.json: not JSON; a landing page is one experience document",
    ]);
    expect(existsSync(join(root, ".stackra/surfaces/landing/bundle-entry.ts"))).toBe(false);
  });
});
