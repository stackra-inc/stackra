/**
 * Stackra file contract:
 * Purpose: unit tests of `emitSurfaceBundle`: a service that records one resource gives a bundle whose entry registers
 *          the panel pages, the resource tree, its routes and its navigation entry, with the resources file and the
 *          service's client beside it under `.stackra/surfaces/<surface>/`; a service with no resource gives an entry
 *          that registers nothing but the surface's packages; a resource without `navigation` gets routes and no link;
 *          a duplicate resource key is refused; a landing-line surface (`resources: false`) gets no resources even when
 *          a service records one, gives the line each seed page, and loads its packages' `./landing` entry.
 * Boundary: test only; hand-written service manifests, no files read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (decision 3: gen writes the console bundle from the
 *                     services' recorded resources); ADR 0436 (amendments of 2026-12-04 and 2026-12-08); ADR 0164 (decision 2);
 *                     ADR 0440 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitSurfaceBundle } from "#core/functions/emit-surface-bundle.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The notes resource the example service records, with a navigation entry. */
const NOTE = {
  module: "notes",
  class: "NoteResource",
  from: "@acme/service-notes/node",
  options: {
    area: "admin",
    navigation: { group: "notes::navigation.group", icon: "notebook", order: 2 },
    operations: { list: "notes.note.browse@1", create: "notes.note.write@1" },
  },
};

/** The example service: it owns the browse query and the write action of its one resource. */
const NOTES: NonNullable<MemberIR["services"]>[number] = {
  member: "notes",
  folder: "services/notes",
  manifest: {
    member: "notes",
    package: "@acme/service-notes",
    version: "0.1.0",
    ui: { resources: { "notes.note": NOTE } },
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
      {
        key: "notes.note.write@1",
        kind: "action",
        module: "notes",
        class: "WriteNoteAction",
        permission: "notes.note.write",
        risk: "L1",
        endpoint: { method: "POST", path: "/notes" },
      },
    ],
  },
};

/** A service that records no resource. */
const HEALTH: NonNullable<MemberIR["services"]>[number] = {
  member: "health",
  folder: "services/health",
  manifest: { member: "health", package: "@acme/service-health", version: "0.1.0" },
};

/** The file at `path` among `files`, or an empty text. */
const fileAt = (files: readonly { path: string; content: string }[], path: string): string =>
  files.find((file) => file.path === path)?.content ?? "";

describe("emitSurfaceBundle", () => {
  it("registers a service's recorded resource: pages, tree, routes and navigation", () => {
    const { files, errors } = emitSurfaceBundle({
      surface: "console",
      product: "acme",
      services: [NOTES, HEALTH],
      packages: [],
    });
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual([
      ".stackra/surfaces/console/bundle-entry.ts",
      ".stackra/surfaces/console/clients/notes.ts",
      ".stackra/surfaces/console/resources.ts",
    ]);
    const resources = fileAt(files, ".stackra/surfaces/console/resources.ts");
    // The bundle has no `#stackra/*` imports of its own: the client sits beside it.
    expect(resources).toContain(
      'import { BrowseNotesQuery, WriteNoteAction } from "./clients/notes";',
    );
    expect(resources).not.toContain("#stackra/clients/");
    expect(resources).toContain(
      '  Note: resource("notes.note", { base: "/notes/notes", list: BrowseNotesQuery, create: WriteNoteAction }),',
    );
    const entry = fileAt(files, ".stackra/surfaces/console/bundle-entry.ts");
    expect(entry).toContain('import { registerResources } from "@stackra/panel";');
    expect(entry).toContain('import { registerPanelPages } from "@stackra/panel/react";');
    expect(entry).toContain('import { toResource } from "@stackra/navigation/react";');
    expect(entry).toContain('import { resourceList } from "./resources";');
    expect(entry).toContain(`  "notes.note": ${JSON.stringify(NOTE)},`);
    expect(entry).toContain('  "notes.note": { label: "Notes", group: "Notes", order: 2 },');
    expect(entry).toContain(
      "export default async function register(shell: Shell): Promise<void> {",
    );
    expect(entry).toContain("  registerPanelPages();");
    expect(entry).toContain("  registerResources(resourceTrees);");
    expect(entry).toContain("  shell.route(...resourceList.flatMap(toResource));");
    // The health service records no resource, so it gets no client.
    expect(files.some((file) => file.path.endsWith("/health.ts"))).toBe(false);
  });

  it("writes an entry that registers only the surface's packages when no service records a resource", () => {
    const { files, errors } = emitSurfaceBundle({
      surface: "console",
      product: "acme",
      services: [HEALTH],
      packages: ["@acme/console-extras"],
    });
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual([".stackra/surfaces/console/bundle-entry.ts"]);
    const entry = fileAt(files, ".stackra/surfaces/console/bundle-entry.ts");
    expect(entry).not.toContain("@stackra/panel");
    expect(entry).not.toContain("./resources");
    expect(entry).toContain('import * as package0 from "@acme/console-extras/console";');
    expect(entry).toContain("const packages = [package0] as unknown as readonly PackageEntry[];");
    expect(entry).toContain(
      "  for (const entry of packages) await (entry.register ?? entry.default)?.(shell);",
    );
  });

  it("routes a resource without navigation but draws no link for it", () => {
    const quiet = {
      ...NOTES,
      manifest: {
        ...NOTES.manifest,
        ui: {
          resources: {
            "notes.note": { ...NOTE, options: { ...NOTE.options, navigation: undefined } },
          },
        },
      },
    };
    const { files } = emitSurfaceBundle({
      surface: "console",
      product: "acme",
      services: [quiet],
      packages: [],
    });
    const entry = fileAt(files, ".stackra/surfaces/console/bundle-entry.ts");
    expect(entry).toContain("const navigation: Record<string, NavLink> = {\n};");
    expect(entry).toContain("  shell.route(...resourceList.flatMap(toResource));");
  });

  it("refuses one resource key recorded by two services' classes", () => {
    const twin = {
      ...HEALTH,
      manifest: {
        ...HEALTH.manifest,
        ui: { resources: { "notes.note": { ...NOTE, class: "OtherNoteResource" } } },
      },
    };
    const { files, errors } = emitSurfaceBundle({
      surface: "console",
      product: "acme",
      services: [NOTES, twin],
      packages: [],
    });
    expect(files).toEqual([]);
    expect(errors.map((error) => error.code)).toEqual(["resource_duplicate"]);
  });

  it("writes a landing bundle: seed pages and the packages' ./landing entries, no resources", () => {
    const home = { type: "statement", props: { text: "Hello" } };
    const { files, errors } = emitSurfaceBundle({
      surface: "landing",
      product: "acme",
      services: [NOTES],
      packages: ["@acme/acme-ui"],
      resources: false,
      pages: [{ path: "/", document: home }],
    });
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual([".stackra/surfaces/landing/bundle-entry.ts"]);
    const entry = fileAt(files, ".stackra/surfaces/landing/bundle-entry.ts");
    expect(entry).not.toContain("@stackra/panel");
    expect(entry).not.toContain("resourceTrees");
    expect(entry).toContain('import * as package0 from "@acme/acme-ui/landing";');
    expect(entry).toContain(`  { path: "/", document: ${JSON.stringify(home)} },`);
    expect(entry).toContain(
      "  for (const { path, document } of pages) shell.page(path, document);",
    );
    expect(entry).toContain(
      "  for (const entry of packages) await (entry.register ?? entry.default)?.(shell);",
    );
  });

  it("writes an empty landing bundle that still type-checks when there is nothing to register", () => {
    const { files } = emitSurfaceBundle({
      surface: "landing",
      product: "acme",
      services: [],
      packages: [],
      resources: false,
    });
    expect(fileAt(files, ".stackra/surfaces/landing/bundle-entry.ts")).toContain("  void shell;");
  });
});
