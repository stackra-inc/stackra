/**
 * Stackra file contract:
 * Purpose: unit tests of `stackra create --surfaces` (STA-3662): `parseSurfaces` reads a comma list in the table's
 *          order and refuses an empty list, an unknown name and `none` beside a surface; `declaredSurfaces` reads what
 *          a profile's root runway turns on; `applySurfaces` writes each chosen surface's entry (`surfaces.console`
 *          and `surfaces.admin` on `stackra/console@0`, `mobile.app` on `stackra/mobile@0` with an identity from the
 *          app's key), drops a declared one not chosen and an empty block, keeps an entry the starter declares as it
 *          is, keeps the runway's comments, every result passes the root runway schema, and the console line package
 *          joins the dev dependencies and the `stackra` catalog only while a `stackra/*` surface needs it;
 *          `starterFiles`' `include` brings the mobile assets a profile left out.
 * Boundary: test only; pure, in-memory files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (decision 3); ADR 0515 (decision 2); STA-3662.
 */
import { parseRunway } from "@stackra/runway";
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { applySurfaces } from "#node/create/functions/apply-surfaces.function";
import { declaredSurfaces } from "#node/create/functions/declared-surfaces.function";
import { parseSurfaces } from "#node/create/functions/parse-surfaces.function";
import { starterFiles } from "#node/create/functions/starter-files.function";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A minimal starter's root runway, commented, with no surface. */
const RUNWAY = [
  "# The root runway.",
  "version: 3",
  "project: shop",
  "environments:",
  "  dev: {}",
  "",
];

/** The app files `applySurfaces` reads: the root runway, package.json and the workspace catalogs. */
const files = (runway: readonly string[] = RUNWAY) =>
  new Map<string, Uint8Array>([
    ["runway.yaml", encoder.encode(runway.join("\n"))],
    [
      "package.json",
      encoder.encode(
        JSON.stringify({ name: "shop", devDependencies: { "@stackra/cli": "catalog:stackra" } }),
      ),
    ],
    [
      "pnpm-workspace.yaml",
      encoder.encode(
        'catalogs:\n  stackra:\n    "@stackra/cli": 0.35.0\n    "@stackra/zod": 0.35.0\n',
      ),
    ],
  ]);

/** The app every call writes. */
const APP = { name: "acme-shop", key: "acmeshop", stackraVersion: "0.35.0" };

/** The parsed YAML or JSON file at `path`. */
const read = (out: ReadonlyMap<string, Uint8Array>, path: string): Record<string, unknown> =>
  parse(decoder.decode(out.get(path))) as Record<string, unknown>;

/** The root runway written, checked against the root runway schema as `stackra validate` checks it. */
const runwayOf = (out: ReadonlyMap<string, Uint8Array>) => {
  const text = decoder.decode(out.get("runway.yaml"));
  expect(() => parseRunway("root", parse(text))).not.toThrow();
  return parse(text) as Record<string, Record<string, unknown> | undefined>;
};

describe("parseSurfaces", () => {
  it("reads a comma list in the table's order, without repeats, and none as no surface", () => {
    expect(parseSurfaces("mobile, console,console")).toEqual(["console", "mobile"]);
    expect(parseSurfaces("console,admin,mobile")).toEqual(["console", "admin", "mobile"]);
    expect(parseSurfaces("NONE")).toEqual([]);
  });

  it("refuses an unknown surface, an empty list and none beside a surface, naming the surfaces", () => {
    expect(() => parseSurfaces("console,till")).toThrow(/till is not a surface/);
    expect(() => parseSurfaces(" , ")).toThrow(/names no surface/);
    expect(() => parseSurfaces("none,console")).toThrow(/none cannot be combined/);
    try {
      parseSurfaces("web");
    } catch (error) {
      expect((error as { hint?: string }).hint).toMatch(/console, admin, mobile/);
    }
  });
});

describe("declaredSurfaces", () => {
  it("reads the surfaces a root runway turns on, and none without a runway", () => {
    const declared = [...RUNWAY, "surfaces:", "  console:", "    shell: stackra/console@0", ""];
    expect(declaredSurfaces(files(declared))).toEqual(["console"]);
    expect(declaredSurfaces(files())).toEqual([]);
    expect(declaredSurfaces(new Map())).toEqual([]);
  });
});

describe("applySurfaces", () => {
  it("writes console, admin and mobile, with the mobile identity from the app's key", () => {
    const out = applySurfaces(files(), ["console", "admin", "mobile"], APP);
    expect(decoder.decode(out.get("runway.yaml")).startsWith("# The root runway.")).toBe(true);
    const runway = runwayOf(out);
    expect(runway["surfaces"]).toEqual({
      console: { shell: "stackra/console@0", delivery: "static" },
      admin: { shell: "stackra/console@0", preset: "admin", delivery: "static" },
    });
    expect(runway["mobile"]).toEqual({
      app: {
        template: "stackra/mobile@0",
        assets: "assets/mobile/app",
        store: "assets/store/app",
        identity: {
          name: { en: "Acme Shop" },
          ios: { bundleId: "com.acmeshop.app" },
          android: { package: "com.acmeshop.app" },
          scheme: "acmeshop",
        },
      },
    });
  });

  it("writes each surface alone, and each combination passes the root runway schema", () => {
    for (const chosen of [["console"], ["admin"], ["mobile"], ["console", "mobile"], []]) {
      const runway = runwayOf(applySurfaces(files(), chosen, APP));
      expect(Object.keys(runway["surfaces"] ?? {})).toEqual(
        chosen.filter((name) => name !== "mobile"),
      );
      expect(runway["mobile"] === undefined).toBe(!chosen.includes("mobile"));
    }
  });

  it("adds the console line package from catalog:stackra and its catalog entry in order", () => {
    const out = applySurfaces(files(), ["console", "admin"], APP);
    expect(read(out, "package.json")["devDependencies"]).toEqual({
      "@stackra/cli": "catalog:stackra",
      "@stackra/stackra-console": "catalog:stackra",
    });
    expect(Object.entries(read(out, "pnpm-workspace.yaml")["catalogs"] ?? {})).toEqual([
      [
        "stackra",
        {
          "@stackra/cli": "0.35.0",
          "@stackra/stackra-console": "0.35.0",
          "@stackra/zod": "0.35.0",
        },
      ],
    ]);
    expect(
      Object.keys(
        (read(out, "pnpm-workspace.yaml")["catalogs"] as Record<string, Record<string, string>>)[
          "stackra"
        ] ?? {},
      ),
    ).toEqual(["@stackra/cli", "@stackra/stackra-console", "@stackra/zod"]);
  });

  it("drops a declared surface not chosen, its empty block and the line package it needed", () => {
    const declared = [
      ...RUNWAY,
      "surfaces:",
      "  # The console, on by default.",
      "  console:",
      "    shell: stackra/console@0",
      "    delivery: static",
      "",
    ];
    const start = files(declared);
    start.set(
      "package.json",
      encoder.encode(
        JSON.stringify({
          devDependencies: {
            "@stackra/cli": "catalog:stackra",
            "@stackra/stackra-console": "catalog:stackra",
          },
        }),
      ),
    );
    const out = applySurfaces(start, ["mobile"], APP);
    const runway = runwayOf(out);
    expect(runway["surfaces"]).toBeUndefined();
    expect(runway["mobile"]).toBeDefined();
    expect(read(out, "package.json")["devDependencies"]).toEqual({
      "@stackra/cli": "catalog:stackra",
    });
  });

  it("keeps an entry the starter declares as it is, and every surface it does not offer", () => {
    const declared = [
      ...RUNWAY,
      "surfaces:",
      "  console:",
      "    shell: os/console@3",
      '    packages: ["@acme/example"]',
      "  landing:",
      "    shell: os/landing@1",
      "",
    ];
    const runway = runwayOf(applySurfaces(files(declared), ["console"], APP));
    expect(runway["surfaces"]).toEqual({
      console: { shell: "os/console@3", packages: ["@acme/example"] },
      landing: { shell: "os/landing@1" },
    });
  });

  it("starts an id with a letter when the key starts with a digit", () => {
    const runway = runwayOf(
      applySurfaces(files(), ["mobile"], { ...APP, name: "3d-shop", key: "3dshop" }),
    );
    expect(runway["mobile"]?.["app"]).toMatchObject({
      identity: { ios: { bundleId: "com.app3dshop.app" }, scheme: "app3dshop" },
    });
  });

  it("returns a starter with no root runway as it is", () => {
    const start = new Map([["package.json", encoder.encode("{}")]]);
    expect(applySurfaces(start, ["console"], APP)).toEqual(start);
  });
});

describe("starterFiles include", () => {
  it("brings the paths a chosen surface names beyond the profile's own", () => {
    const starter = new Map<string, Uint8Array>(
      Object.entries({
        "stackra.starter.yaml":
          'version: 1\nrename:\n  - from: acme\n    to: "{key}"\nprofiles:\n  minimal:\n    include: ["package.json"]\n',
        "package.json": "{}",
        "assets/mobile/app/.gitkeep": "",
        "assets/store/app/en/name.txt": "acme\n",
        "assets/store/app/ar/name.txt": "acme\n",
        "assets/landing/index.json": "{}",
      }).map(([path, body]) => [path, encoder.encode(body)]),
    );
    const options = { profile: "minimal", name: "shop", scope: "@shop", stackraVersion: "0.35.0" };
    expect(starterFiles(starter, options).has("assets/store/app/en/name.txt")).toBe(false);
    const out = starterFiles(starter, {
      ...options,
      include: ["assets/mobile/app/**", "assets/store/app/**"],
    });
    expect([...out.keys()].filter((path) => path.startsWith("assets/")).sort()).toEqual([
      "assets/mobile/app/.gitkeep",
      "assets/store/app/ar/name.txt",
      "assets/store/app/en/name.txt",
    ]);
    // The rename applies to them as to every other file.
    expect(decoder.decode(out.get("assets/store/app/ar/name.txt"))).toBe("shop\n");
  });
});
