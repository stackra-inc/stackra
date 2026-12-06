/**
 * Stackra file contract:
 * Purpose: hold `stackra create`'s pure parts to their contract: a profile writes only its paths and overlays, less
 *          its `exclude` globs, the
 *          rename list and the catalog pin apply, the starter's own files never reach the app, a malformed manifest or
 *          an unknown profile is refused; the rename is one pass, so a name holding the placeholder survives; the
 *          spelling list learns the app's words; the package answers land in package.json in the formatter's order with
 *          the matching licence file, and every repository form is read or refused; a service's tsconfig gets the
 *          Encore paths of its imports; the gen tree groups by member and kind; a starter's files describe the
 *          doctor workspace of the app they make; each Stackra scope gets its `.npmrc` registry line (the chosen
 *          registry's when one is chosen), and a starter `.npmrc` that maps one to a public registry is refused
 *          (ADR 0453, STA-2897).
 * Boundary: pure functions on in-memory files; runs no command.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0515; STA-1952 spec FR-006, FR-007, FR-010 and FR-015; STA-2859;
 *                     STA-2877 plan items A14, A16 and A22; ADR 0453 (decisions 4 and 10; STA-2900).
 */
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";

import { test } from "@stackra/testing";

import { appMetadata } from "#node/create/functions/app-metadata.function";
import { genTree } from "#node/create/functions/gen-tree.function";
import { repositoryFields } from "#node/create/functions/repository-fields.function";
import { starterFiles } from "#node/create/functions/starter-files.function";
import { starterTarball } from "#node/create/functions/starter-tarball.function";
import { starterWorkspace } from "#node/create/functions/starter-workspace.function";
import { doctorNeeds } from "#node/doctor/functions/doctor-needs.function";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const MANIFEST = `version: 1
rename:
  - from: "@figentra/acme-"
    to: "{scope}/"
  - from: acme-platform
    to: "{name}"
  - from: "key: acme"
    to: "key: {key}"
profiles:
  minimal:
    include: ["*", "apps/console/**", "services/example/**"]
    overlay:
      runway.yaml: starter/minimal/runway.yaml
  full:
    include: ["**"]
`;

const starter = (extra: Record<string, string | Uint8Array> = {}) =>
  new Map<string, Uint8Array>(
    Object.entries({
      "stackra.starter.yaml": MANIFEST,
      ".github/workflows/ci.yml": "on: push\n",
      "package.json": '{"name":"acme-platform","scripts":{"dev":"stackra dev"}}',
      "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
      ".infisical.yaml": "workspaceId: template-project\n",
      "pnpm-workspace.yaml":
        '# the catalogs\ncatalogs:\n  stackra:\n    "@stackra/cli": ^0.3.0 # the CLI\n    "@stackra/gen": ^0.3.0\n',
      "runway.yaml": "project: acme-platform\nproduct:\n  key: acme\nsurfaces: {}\n",
      "starter/minimal/runway.yaml": "project: acme-platform\nproduct:\n  key: acme\n",
      "apps/console/package.json":
        '{"name":"@figentra/acme-console","stackra":{"tier":"app","runtimes":["browser"]}}',
      "apps/console/runway.yaml": "version: 3\nenvironments:\n  dev:\n    port: 3710\n",
      "apps/docs/package.json": '{"name":"@figentra/acme-docs"}',
      "services/example/package.json":
        '{"name":"@figentra/acme-service-example","stackra":{"tier":"service","runtimes":["node"]},"dependencies":{"@stackra/actions":"catalog:stackra"}}',
      "services/example/assets/logo.png": new Uint8Array([137, 80, 78, 71, 0, 1, 2]),
      ...extra,
    }).map(([path, body]) => [path, typeof body === "string" ? encoder.encode(body) : body]),
  );

const options = { profile: "minimal", name: "demo-app", scope: "@demo", stackraVersion: "0.5.1" };
const read = (files: Map<string, Uint8Array>, path: string) => decoder.decode(files.get(path));

test("a profile writes only its paths, its overlays and never the starter's own files", () => {
  const files = starterFiles(starter(), options);
  assert.deepEqual([...files.keys()].sort(), [
    ".npmrc",
    "apps/console/package.json",
    "apps/console/runway.yaml",
    "package.json",
    "pnpm-workspace.yaml",
    "runway.yaml",
    "services/example/assets/logo.png",
    "services/example/package.json",
  ]);
  assert.doesNotMatch(read(files, "runway.yaml"), /surfaces/);
  const full = starterFiles(starter(), { ...options, profile: "full" });
  assert.equal(full.has("apps/docs/package.json"), true);
  // `**` keeps dotfiles too (path.matchesGlob alone skips them).
  assert.equal(full.has(".github/workflows/ci.yml"), true);
  // The template's Infisical binding never rides along, even in a profile that takes every file.
  assert.equal(full.has(".infisical.yaml"), false);
});

test("the rename list, the catalog pin and the registry line apply; binary files pass untouched", () => {
  const files = starterFiles(starter(), options);
  assert.equal(JSON.parse(read(files, "package.json")).name, "demo-app");
  assert.equal(
    JSON.parse(read(files, "services/example/package.json")).name,
    "@demo/service-example",
  );
  assert.match(read(files, "runway.yaml"), /project: demo-app\nproduct:\n {2}key: demoapp/);
  const workspace = read(files, "pnpm-workspace.yaml");
  assert.match(workspace, /# the catalogs/);
  assert.match(workspace, /"@stackra\/cli": 0\.5\.1/);
  assert.match(workspace, /"@stackra\/gen": 0\.5\.1/);
  assert.doesNotMatch(workspace, /overrides/);
  assert.match(
    read(files, ".npmrc"),
    /^@stackra:registry=https:\/\/npm\.stackra\.figentra\.com\/\n/,
  );
  assert.deepEqual(
    files.get("services/example/assets/logo.png"),
    new Uint8Array([137, 80, 78, 71, 0, 1, 2]),
  );
});

test("the rename is one pass: a name or scope that holds the placeholder comes out as itself (A14, L23)", () => {
  // The template's own rule list: most specific first, and a last rule that turns every other `acme` into the key.
  const manifest = `version: 1
rename:
  - from: "@figentra/acme-"
    to: "{scope}/"
  - from: "@acme/"
    to: "{scope}/"
  - from: acme-platform
    to: "{name}"
  - from: acme
    to: "{key}"
profiles:
  minimal:
    include: ["**"]
`;
  const files = starter({
    "stackra.starter.yaml": manifest,
    "README.md":
      "# acme-platform\n\nTeam @acme/platform-team owns @figentra/acme-service-example (key acme).\n",
  });
  for (const [name, scope, key] of [
    ["acme2-shop", "@acme2-shop", "acme2shop"],
    ["acme2-shop", "@acme-labs", "acme2shop"],
    ["9-acme-9", "@acme9", "9acme9"],
  ] as const) {
    const out = starterFiles(files, { ...options, name, scope });
    assert.equal(JSON.parse(read(out, "package.json")).name, name);
    assert.equal(
      JSON.parse(read(out, "services/example/package.json")).name,
      `${scope}/service-example`,
    );
    assert.match(
      read(out, "runway.yaml"),
      new RegExp(`project: ${name}\\nproduct:\\n {2}key: ${key}\\n`),
    );
    assert.equal(
      read(out, "README.md"),
      `# ${name}\n\nTeam ${scope}/platform-team owns ${scope}/service-example (key ${key}).\n`,
    );
  }
});

test("the spelling list knows the app's name, key and a scope that is no dictionary word (A16, L22)", () => {
  const cspell = [
    "# the app's spelling",
    'version: "0.2"',
    "words:",
    "  # Stackra vocabulary.",
    "  - stackra",
    "  # This app's name.",
    "  - acme",
    "  - acme-platform",
    "  # This app's words.",
    "  - allkeys",
    "",
  ].join("\n");
  const manifest = MANIFEST.replace(
    '  - from: "key: acme"\n    to: "key: {key}"\n',
    '  - from: acme\n    to: "{key}"\n',
  );
  const files = starterFiles(
    starter({ "stackra.starter.yaml": manifest, "cspell.config.yaml": cspell }),
    { ...options, name: "northwind-field-ops", scope: "@zylo-k9" },
  );
  assert.equal(
    read(files, "cspell.config.yaml"),
    [
      "# the app's spelling",
      'version: "0.2"',
      "words:",
      "  # Stackra vocabulary.",
      "  - stackra",
      "  # This app's name.",
      "  - northwindfieldops",
      "  - northwind-field-ops",
      "  - zylo-k9",
      "  # This app's words.",
      "  - allkeys",
      "",
    ].join("\n"),
  );
  // A scope the list already holds, in any case, is not added twice; a starter without the list is left alone.
  const again = starterFiles(
    starter({
      "stackra.starter.yaml": manifest,
      "cspell.config.yaml": cspell.replace("allkeys", "Zylo-K9"),
    }),
    { ...options, name: "northwind-field-ops", scope: "@zylo-k9" },
  );
  assert.equal(read(again, "cspell.config.yaml").match(/zylo-k9/gi)?.length, 1);
  assert.equal(starterFiles(starter(), options).has("cspell.config.yaml"), false);
});

test("a service's tsconfig gets the paths Encore reads from its imports; other members keep theirs (STA-2794)", () => {
  const preset = '// header\n{ "extends": "@stackra/typescript-config/service" }\n';
  const files = starterFiles(
    starter({
      "services/example/package.json": JSON.stringify({
        name: "@figentra/acme-service-example",
        stackra: { tier: "service", runtimes: ["node"] },
        imports: {
          "#modules/*": ["./src/modules/*", "./src/modules/*.ts", "./src/modules/*/index.ts"],
          "#assets/*": "./assets/*",
        },
      }),
      "services/example/tsconfig.json": preset,
      "apps/console/tsconfig.json": preset,
    }),
    options,
  );
  const tsconfig = read(files, "services/example/tsconfig.json");
  assert.match(tsconfig, /^\/\/ header\n/);
  assert.deepEqual(JSON.parse(tsconfig.replace(/^\/\/.*\n/, "")), {
    extends: "@stackra/typescript-config/service",
    compilerOptions: {
      paths: { "#modules/*": ["./src/modules/*"], "#assets/*": ["./assets/*"] },
    },
  });
  assert.equal(read(files, "apps/console/tsconfig.json"), preset);
});

test("tarballs become pnpm overrides; an existing .npmrc keeps its lines", () => {
  const files = starterFiles(
    starter({ ".npmrc": "@figentra:registry=https://npm.stackra.figentra.com/" }),
    {
      ...options,
      tarballs: { "@stackra/cli": "file:/tmp/stackra-cli-0.5.1.tgz" },
    },
  );
  assert.match(
    read(files, "pnpm-workspace.yaml"),
    /overrides:\n {2}"@stackra\/cli": file:\/tmp\/stackra-cli-0\.5\.1\.tgz/,
  );
  assert.equal(
    read(files, ".npmrc"),
    "@figentra:registry=https://npm.stackra.figentra.com/\n@stackra:registry=https://npm.stackra.figentra.com/\n@stackra-pro:registry=https://npm.stackra.figentra.com/\n",
  );
});

test("a starter .npmrc keeps its own Stackra registry line and gets the missing scope (ADR 0453)", () => {
  const files = starterFiles(
    starter({ ".npmrc": "@stackra:registry=http://localhost:8787/\n" }),
    options,
  );
  assert.equal(
    read(files, ".npmrc"),
    "@stackra:registry=http://localhost:8787/\n@stackra-pro:registry=https://npm.stackra.figentra.com/\n",
  );
});

test("a starter .npmrc that maps a Stackra scope to a public registry is refused (ADR 0453)", () => {
  assert.throws(
    () =>
      starterFiles(
        starter({ ".npmrc": "@stackra:registry=https://registry.npmjs.org/\n" }),
        options,
      ),
    /maps @stackra to https:\/\/registry\.npmjs\.org\/, a public registry/,
  );
  assert.throws(
    () =>
      starterFiles(
        starter({ ".npmrc": "  @stackra-pro:registry = https://npm.pkg.github.com/\n" }),
        options,
      ),
    /maps @stackra-pro to https:\/\/npm\.pkg\.github\.com\/, a public registry/,
  );
});

test("a profile's exclude globs keep matching files out, dot paths included; an overlay still wins", () => {
  const manifest = MANIFEST.replace(
    'include: ["**"]\n',
    'include: ["**"]\n    exclude: [".github/workflows/internal-*.yml", "apps/docs/**", "runway.yaml"]\n',
  ).replace(
    "    overlay:\n",
    '    exclude: [".github/workflows/internal-*.yml", "runway.yaml"]\n    overlay:\n',
  );
  const files = starter({
    "stackra.starter.yaml": manifest,
    ".github/workflows/internal-approve.yml": "on: workflow_dispatch\n",
    ".github/workflows/internal-baseline.yml": "on: push\n",
  });
  const full = starterFiles(files, { ...options, profile: "full" });
  assert.equal(full.has(".github/workflows/internal-approve.yml"), false);
  assert.equal(full.has(".github/workflows/internal-baseline.yml"), false);
  assert.equal(full.has(".github/workflows/ci.yml"), true);
  assert.equal(full.has("apps/docs/package.json"), false);
  assert.equal(full.has("runway.yaml"), false);
  assert.equal(full.has("services/example/package.json"), true);
  // The minimal profile excludes runway.yaml too, yet its overlay writes the profile's own.
  const minimal = starterFiles(files, options);
  assert.match(read(minimal, "runway.yaml"), /key: demoapp/);
  assert.equal(minimal.has(".github/workflows/internal-approve.yml"), false);
  // Without exclude, the same globs take every workflow, as before.
  const plain = starterFiles(starter({ ".github/workflows/internal-approve.yml": "on: push\n" }), {
    ...options,
    profile: "full",
  });
  assert.equal(plain.has(".github/workflows/internal-approve.yml"), true);
});

test("a chosen registry maps @stackra and moves every scope the starter maps to the default registry", () => {
  const npmrc = [
    "# the scopes",
    "@stackra:registry=https://npm.stackra.figentra.com/",
    "@stackra-pro:registry=https://npm.stackra.figentra.com",
    "@other:registry=https://other.test/",
    "",
  ].join("\n");
  const files = starterFiles(starter({ ".npmrc": npmrc }), {
    ...options,
    registry: "http://localhost:8787/",
  });
  assert.equal(
    read(files, ".npmrc"),
    [
      "# the scopes",
      "@stackra:registry=http://localhost:8787/",
      "@stackra-pro:registry=http://localhost:8787/",
      "@other:registry=https://other.test/",
      "",
    ].join("\n"),
  );
  // A starter without an .npmrc gets a line per Stackra scope, naming the chosen registry.
  assert.equal(
    read(starterFiles(starter(), { ...options, registry: "https://mirror.test/" }), ".npmrc"),
    "@stackra:registry=https://mirror.test/\n@stackra-pro:registry=https://mirror.test/\n",
  );
});

test("a malformed manifest, an unknown profile and a missing overlay are refused", () => {
  assert.throws(() => starterFiles(new Map(), options), /has no stackra\.starter\.yaml/);
  assert.throws(
    () => starterFiles(starter({ "stackra.starter.yaml": "version: 2\n" }), options),
    /not a version 1 starter manifest/,
  );
  assert.throws(
    () =>
      starterFiles(
        starter({
          "stackra.starter.yaml": MANIFEST.replace(
            'include: ["**"]',
            'include: ["**"]\n    exclude: x',
          ),
        }),
        options,
      ),
    /not a version 1 starter manifest \(rename, profiles\.<name>\.include, optional exclude\)/,
  );
  assert.throws(
    () => starterFiles(starter(), { ...options, profile: "tiny" }),
    /no profile tiny; it has minimal, full/,
  );
  const broken = starter();
  broken.delete("starter/minimal/runway.yaml");
  assert.throws(
    () => starterFiles(broken, options),
    /overlay runway\.yaml: the starter has no starter\/minimal\/runway\.yaml/,
  );
});

/** A minimal profile's root package.json, as the starter ships it. */
const MINIMAL_PACKAGE = `${JSON.stringify(
  {
    name: "shop",
    version: "0.0.0",
    private: true,
    description: "A Stackra app: one pnpm and Turborepo workspace with one service.",
    license: "UNLICENSED",
    type: "module",
    scripts: { dev: "stackra dev" },
  },
  null,
  2,
)}\n`;

test("the package answers land in package.json in the formatter's order, with the licence file (A22)", () => {
  const files = new Map([["package.json", encoder.encode(MINIMAL_PACKAGE)]]);
  const out = appMetadata(files, {
    name: "shop",
    description: "Orders and stock for the shop",
    license: "MIT",
    author: "Jane Doe <jane@example.com> (https://jane.example.com)",
    repository: "acme",
    year: 2026,
  });
  const manifest = JSON.parse(read(out, "package.json")) as Record<string, unknown>;
  assert.deepEqual(Object.keys(manifest), [
    "name",
    "version",
    "private",
    "description",
    "homepage",
    "bugs",
    "license",
    "author",
    "repository",
    "type",
    "scripts",
  ]);
  assert.equal(manifest["description"], "Orders and stock for the shop");
  assert.equal(manifest["license"], "MIT");
  assert.equal(manifest["author"], "Jane Doe <jane@example.com> (https://jane.example.com)");
  assert.deepEqual(manifest["repository"], {
    type: "git",
    url: "git+https://github.com/acme/shop.git",
  });
  assert.equal(manifest["homepage"], "https://github.com/acme/shop#readme");
  assert.deepEqual(manifest["bugs"], { url: "https://github.com/acme/shop/issues" });
  assert.match(read(out, "LICENSE"), /^MIT License\n\nCopyright \(c\) 2026 Jane Doe\n/);
  assert.match(read(out, "package.json"), /\n$/);
  // The scope joins the starter's stackra block for `stackra new` (A15).
  const scoped = appMetadata(
    new Map([
      [
        "package.json",
        encoder.encode(
          MINIMAL_PACKAGE.replace('"type"', '"stackra": { "encore": "1.58.10" },\n  "type"'),
        ),
      ],
    ]),
    { name: "shop", scope: "@acme", year: 2026 },
  );
  assert.deepEqual(JSON.parse(read(scoped, "package.json")).stackra, {
    encore: "1.58.10",
    scope: "@acme",
  });
  // ISC with no author names the app's authors as the holder.
  const isc = appMetadata(files, { name: "shop", license: "ISC", year: 2026 });
  assert.match(read(isc, "LICENSE"), /^ISC License\n\nCopyright \(c\) 2026 the shop authors\n/);
});

test("a Figentra product (scope @figentra) gets no stackra.scope, so `stackra new` keeps ADR 0349's names (L9)", () => {
  const pinned = new Map([
    [
      "package.json",
      encoder.encode(
        MINIMAL_PACKAGE.replace('"type"', '"stackra": { "encore": "1.58.10" },\n  "type"'),
      ),
    ],
  ]);
  const product = appMetadata(pinned, { name: "velora", scope: "@figentra", year: 2026 });
  // The starter's stackra block is kept as it was, with no scope: `memberNaming` then takes the runway's product key
  // and names a new service `@figentra/<key>-service-<name>`, not `@figentra/service-<name>`.
  assert.deepEqual(JSON.parse(read(product, "package.json")).stackra, { encore: "1.58.10" });
  // Any other scope is still written.
  const other = appMetadata(pinned, { name: "shop", scope: "@acme", year: 2026 });
  assert.equal(JSON.parse(read(other, "package.json")).stackra.scope, "@acme");
});

test("the starter's own licence keeps its file; another licence replaces it; no answer changes nothing", () => {
  const mit = new Map([
    ["package.json", encoder.encode(MINIMAL_PACKAGE.replace("UNLICENSED", "MIT"))],
    ["LICENSE", encoder.encode("MIT License\n\nCopyright (c) 2025 The template's holder\n")],
  ]);
  const kept = appMetadata(mit, { name: "shop", license: "MIT", year: 2026 });
  assert.equal(read(kept, "LICENSE"), "MIT License\n\nCopyright (c) 2025 The template's holder\n");
  assert.equal(read(kept, "package.json"), read(mit, "package.json"));
  const closed = appMetadata(mit, { name: "shop", license: "UNLICENSED", year: 2026 });
  assert.equal(closed.has("LICENSE"), false);
  assert.equal(JSON.parse(read(closed, "package.json")).license, "UNLICENSED");
  // Empty answers and the starter's licence leave the bytes as the starter shipped them.
  const minimal = new Map([["package.json", encoder.encode(MINIMAL_PACKAGE)]]);
  const same = appMetadata(minimal, {
    name: "shop",
    license: "UNLICENSED",
    author: "",
    repository: " ",
    year: 2026,
  });
  assert.equal(read(same, "package.json"), MINIMAL_PACKAGE);
  assert.equal(same.has("LICENSE"), false);
});

/** The `full` profile's root files as the template ships them: MIT, its holder, and a notice that names MIT. */
const FULL = () =>
  new Map([
    ["package.json", encoder.encode(MINIMAL_PACKAGE.replace("UNLICENSED", "MIT"))],
    ["LICENSE", encoder.encode("MIT License\n\nCopyright (c) 2026 Figentra Technologies L.L.C\n")],
    [
      "NOTICE",
      encoder.encode(
        "This project is MIT-licensed (LICENSE), with these exclusions:\n\n- The brand images are not covered by the MIT\n  licence; see .github/assets/NOTICE.\n",
      ),
    ],
  ]);

test("an author given for the starter's own MIT licence is the copyright holder, not the template's (M1)", () => {
  for (const license of [undefined, "MIT"])
    assert.match(
      read(
        appMetadata(FULL(), {
          name: "shop",
          ...(license === undefined ? {} : { license }),
          author: "Jane Doe <jane@example.com>",
          year: 2027,
        }),
        "LICENSE",
      ),
      /^MIT License\n\nCopyright \(c\) 2027 Jane Doe\n\nPermission is hereby granted/,
    );
  // With no author the starter's file stays as shipped (the owner's L30 question decides its holder line).
  assert.match(
    read(appMetadata(FULL(), { name: "shop", license: "MIT", year: 2027 }), "LICENSE"),
    /Figentra/,
  );
});

test("another licence makes the root NOTICE name it instead of MIT (M2)", () => {
  const closed = read(
    appMetadata(FULL(), { name: "shop", license: "UNLICENSED", year: 2027 }),
    "NOTICE",
  );
  assert.doesNotMatch(closed, /MIT/);
  assert.match(
    closed,
    /^This project is not licensed to others \(UNLICENSED: all rights reserved\), with/,
  );
  assert.match(closed, /not covered by the project's\n {2}licence/);
  const isc = read(appMetadata(FULL(), { name: "shop", license: "ISC", year: 2027 }), "NOTICE");
  assert.match(isc, /^This project is ISC-licensed \(LICENSE\), with/);
  assert.doesNotMatch(isc, /MIT/);
  // The starter's own licence leaves the notice as shipped.
  assert.match(
    read(appMetadata(FULL(), { name: "shop", license: "MIT", year: 2027 }), "NOTICE"),
    /MIT-licensed/,
  );
});

test("a starter package.json that does not parse is refused with the file named (L7)", () => {
  assert.throws(
    () =>
      appMetadata(new Map([["package.json", encoder.encode("{ nope")]]), {
        name: "shop",
        year: 2027,
      }),
    /the starter's package\.json does not parse/,
  );
});

/** The three fields a GitHub repository answer fills. */
const github = (owner: string, repo: string) => ({
  repository: { type: "git", url: `git+https://github.com/${owner}/${repo}.git` },
  homepage: `https://github.com/${owner}/${repo}#readme`,
  bugs: { url: `https://github.com/${owner}/${repo}/issues` },
});

test("repositoryFields reads a handle, owner/repo and git URLs, and refuses anything else", () => {
  assert.deepEqual(repositoryFields("acme", "shop"), github("acme", "shop"));
  assert.deepEqual(repositoryFields("@acme-labs", "shop"), github("acme-labs", "shop"));
  assert.deepEqual(repositoryFields("acme/store.web", "shop"), github("acme", "store.web"));
  assert.deepEqual(repositoryFields("github:acme/store", "shop"), github("acme", "store"));
  assert.deepEqual(
    repositoryFields("https://github.com/acme/store.git", "shop"),
    github("acme", "store"),
  );
  assert.deepEqual(
    repositoryFields("git@github.com:acme/store.git", "shop"),
    github("acme", "store"),
  );
  // Another host: the repository only, because its page and issue addresses cannot be derived.
  assert.deepEqual(repositoryFields("https://gitlab.com/acme/store.git", "shop"), {
    repository: { type: "git", url: "https://gitlab.com/acme/store.git" },
  });
  // A trailing .git is never doubled, in any form (L3).
  assert.deepEqual(repositoryFields("acme/shop.git", "x"), github("acme", "shop"));
  assert.deepEqual(repositoryFields("github:acme/shop.git", "x"), github("acme", "shop"));
  // A link copied from the browser still gives homepage and bugs (L4).
  for (const url of [
    "https://github.com/acme/shop/tree/main",
    "http://github.com/acme/shop",
    "https://www.github.com/acme/shop/",
    "https://github.com/acme/shop.git#readme",
  ])
    assert.deepEqual(repositoryFields(url, "x"), github("acme", "shop"));
  // A name GitHub refuses: `..` is refused, and a bare handle maps the app name's `~` to `-` (L3, L5).
  assert.throws(() => repositoryFields("acme/..", "x"), /not one GitHub accepts/);
  assert.deepEqual(repositoryFields("acme", "my~shop"), github("acme", "my-shop"));
  assert.deepEqual(repositoryFields("acme/.github", "x"), github("acme", ".github"));
  assert.throws(() => repositoryFields("not a repository", "shop"), /GitHub handle/);
  assert.throws(() => repositoryFields("-acme", "shop"), /GitHub handle/);
});

test("a starter's files describe the app's doctor workspace", () => {
  const workspace = starterWorkspace(starterFiles(starter(), options));
  assert.deepEqual(workspace.devPorts, [3710]);
  assert.deepEqual([...doctorNeeds(workspace)].sort(), ["services", "stackra"]);
});

/** A gzipped ustar archive of these files under `package/`, as npm packs one. */
function tgz(entries: Record<string, string | Uint8Array>): Uint8Array {
  const blocks: Uint8Array[] = [];
  for (const [path, body] of Object.entries(entries)) {
    const header = new Uint8Array(512);
    const field = (offset: number, value: string) => header.set(encoder.encode(value), offset);
    const bytes = typeof body === "string" ? encoder.encode(body) : body;
    field(0, `package/${path}`);
    field(100, "0000644\0");
    field(124, `${bytes.length.toString(8).padStart(11, "0")}\0`);
    field(156, "0");
    field(257, "ustar\0");
    field(148, "        ");
    const sum = header.reduce((total, byte) => total + byte, 0);
    field(148, `${sum.toString(8).padStart(6, "0")}\0 `);
    const data = new Uint8Array(Math.ceil(bytes.length / 512) * 512);
    data.set(bytes);
    blocks.push(header, data);
  }
  blocks.push(new Uint8Array(1024));
  return gzipSync(Buffer.concat(blocks));
}

test("starterTarball returns the template under template/, or the whole tarball without one", () => {
  const packed = starterTarball(
    tgz({
      "package.json": '{"name":"@stackra/starter"}',
      "template/package.json": '{"name":"acme-platform"}',
    }),
  );
  assert.deepEqual([...packed.keys()], ["package.json"]);
  assert.equal(read(packed, "package.json"), '{"name":"acme-platform"}');
  assert.deepEqual(
    [...starterTarball(tgz({ "stackra.starter.yaml": "version: 1\n" })).keys()],
    ["stackra.starter.yaml"],
  );
});

test("starterTarball reads the published starter's nested dist/template.tgz whole, dotfiles included", () => {
  const template = tgz({
    "stackra.starter.yaml": "version: 1\n",
    ".npmrc": "engine-strict=true\n",
    ".gitignore": "node_modules/\n",
    "package.json": '{"name":"acme-platform"}',
  });
  const packed = starterTarball(
    tgz({
      "package.json": '{"name":"@stackra/starter"}',
      "dist/template.tgz": template,
      // A stray template/ folder beside the archive is not read: the archive is the starter.
      "template/stale.txt": "old\n",
    }),
  );
  assert.deepEqual([...packed.keys()].sort(), [
    ".gitignore",
    ".npmrc",
    "package.json",
    "stackra.starter.yaml",
  ]);
  assert.equal(read(packed, ".npmrc"), "engine-strict=true\n");
  assert.equal(read(packed, "package.json"), '{"name":"acme-platform"}');
});

test("starterTarball refuses a nested archive whose path climbs out", () => {
  assert.throws(
    () => starterTarball(tgz({ "dist/template.tgz": tgz({ "../escape.txt": "x" }) })),
    /outside its folder/,
  );
});

test("genTree has one node per member, a child per kind with its count and note, and the files under it", () => {
  const paths = [
    "services/example/stackra.manifest.json",
    "services/example/.stackra/gen/wiring.ts",
    "services/example/.stackra/gen/schemas/example.ts",
    "services/example/stackra-encore/example/api.ts",
    "services/example/stackra-encore/example/encore.service.ts",
    "services/example/.stackra/entry/node.ts",
    "services/example/encore.app",
    "apps/console/.stackra/gen/routes.ts",
    "apps/console/.stackra/vitest.config.ts",
    "apps/console/vitest.config.ts",
    "apps/console/tsconfig.build.json",
  ];
  assert.deepEqual(genTree(paths), [
    {
      label: "apps/console",
      children: [
        { label: ".stackra/gen/", note: "routes" },
        { label: ".stackra/ (tool configs)", note: "configs, tests, graph" },
        {
          label: "member root",
          note: "vitest.config.ts, tsconfig.build.json",
          count: 2,
          children: [{ label: "tsconfig.build.json" }, { label: "vitest.config.ts" }],
        },
      ],
    },
    {
      label: "services/example",
      children: [
        { label: "stackra.manifest.json", note: "the contract" },
        {
          label: ".stackra/gen/",
          note: "wiring, schemas",
          count: 2,
          children: [
            { label: ".stackra/gen/schemas/example.ts" },
            { label: ".stackra/gen/wiring.ts" },
          ],
        },
        {
          label: "stackra-encore/",
          // The printed tree names no engine (A33); the folder name is the generator's, not prose.
          note: "the engine's services",
          count: 2,
          children: [
            { label: "stackra-encore/example/api.ts" },
            { label: "stackra-encore/example/encore.service.ts" },
          ],
        },
        { label: ".stackra/entry/node.ts", note: "an entry" },
        { label: "member root", note: "encore.app" },
      ],
    },
  ]);
});
