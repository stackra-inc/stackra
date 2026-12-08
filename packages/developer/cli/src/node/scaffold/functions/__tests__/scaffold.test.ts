/**
 * Stackra file contract:
 * Purpose: hold `scaffold` (the template kinds of `stackra new`, was `scaffold.mjs`) to its templates' contract: each member kind renders the v3 shape with no token
 *          left, the entries and data flags, and the files copied byte for byte. In an app, a package states the
 *          app's licence and carries a LICENSE only when the app has one (R3 of the 0.34.0 CLI test matrix). A UI
 *          package (STA-3669) exports one `./<entry>` per picked entry, each naming its file, with its example part,
 *          its runtime, its aliases and its peers, and its words in English and Arabic.
 * Boundary: renders into temp directories; never writes this checkout.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0182 (testing strategy). ADR 0126 (member shapes and
 *                     scaffold templates).
 */
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { test } from "@stackra/testing";

import {
  CATEGORY_NAMES,
  ENTRY_NAMES,
  OPTIONAL_ENTRY_NAMES,
  checkMember as check,
  checkExports,
  checkMemberMetadata,
  stripJsonc,
  type PackageManifest,
} from "@stackra/repo-checks/node";

import { BINARY_RE } from "#node/scaffold/constants/binary-re.constant";
import { parseEntries } from "#node/scaffold/functions/parse-entries.function";
import { scaffold } from "#node/scaffold/functions/scaffold.function";

const TOKENS =
  /\{\{\s*(NAME|PACKAGE|PASCAL|CAMEL|CONSTANT|TITLE|DESCRIPTION|PORT|CATEGORY|ENTRIES)\s*\}\}/;
const tmp = () => mkdtempSync(join(tmpdir(), "scaffold-"));
/** A parsed package.json as the assertions read it. */
type Pkg = PackageManifest & {
  readonly scripts?: Readonly<Record<string, string>>;
  readonly imports?: Readonly<Record<string, unknown>>;
};
/** A parsed turbo.jsonc or tsconfig.json. */
type Config = { readonly extends?: string; readonly tags?: readonly string[] };

const render = (kind: string, name: string, extra: object = {}): ReturnType<typeof scaffold> =>
  scaffold({
    kind,
    name,
    root: tmp(),
    format: false,
    description: 'Say "hi".',
    summary: "Reach for it in tests.",
    ...extra,
  });
const json = <T = Pkg>(dest: string, f: string): T =>
  JSON.parse(stripJsonc(readFileSync(join(dest, f), "utf8"))) as T;

const cases: [string, string, object][] = [
  ["package", "billing-core", { category: "data" }],
  ["package", "cache", { category: "runtime", entries: OPTIONAL_ENTRY_NAMES, data: true }],
  ["package", "tokens", { category: "design-system", entries: OPTIONAL_ENTRY_NAMES }],
  ["ui-package", "billing-ui", {}],
  ["ui-package", "kiosk-ui", { category: "commerce", entries: "native,console" }],
  ["tooling", "sample", {}],
  ["app:console", "admin", {}],
  ["app:mobile", "sample", {}],
  ["app:desktop", "studio", {}],
  ["app:docs", "handbook", {}],
];

for (const [kind, name, extra] of cases)
  test(`renders ${kind} ${name} as a conforming member`, () => {
    const { dest, rel, files } = render(kind, name, extra);
    assert.ok(files.length > 3);
    for (const f of files) {
      assert.ok(!TOKENS.test(f), `token left in path ${f}`);
      const text = readFileSync(join(dest, f), "utf8");
      assert.ok(!TOKENS.test(text), `token left in ${f}`);
      assert.ok(!/\bTODO\b/.test(text), `TODO in ${f}`);
      assert.ok(!/\benum\s+\w+\s*\{/.test(text), `enum in ${f}`);
      // tsc and the .jsonc tools take comments; every other .json stays strict.
      if (/\.jsonc$|tsconfig\.json$/.test(f)) JSON.parse(stripJsonc(text));
      else if (f.endsWith(".json")) JSON.parse(text);
    }
    for (const f of ["README.md", "AGENTS.md", "CHANGELOG.md", "package.json"])
      assert.ok(files.includes(f), `${f} missing`);
    assert.equal(
      files.includes("LICENSE"),
      kind === "package" || kind === "tooling" || kind === "ui-package",
    );
    const pkg = json(dest, "package.json");
    const findings = check({
      dir: rel,
      pkg,
      turbo: json<Config>(dest, "turbo.jsonc"),
      tsconfig: files.includes("tsconfig.json") ? json<Config>(dest, "tsconfig.json") : undefined,
    });
    assert.deepEqual(findings, []);
    assert.deepEqual(
      checkMemberMetadata({ dir: rel, pkg, turbo: json<Config>(dest, "turbo.jsonc") }),
      [],
      "the npm metadata, stackra field and turbo tags pnpm validate requires",
    );
    if (kind === "package" || kind === "ui-package")
      assert.deepEqual(checkExports(pkg.exports), []);
  });

const readText = (dest: string, f: string): string => readFileSync(join(dest, f), "utf8");

const tokenRefs = (text: string): string[] =>
  [...text.matchAll(/@stackra\/tokens\/[^"'\s)]+/g)].map((m) => m[0]);

// @covers sta-173:FR-003 sta-173:P-003 sta-350:FR-005
test("app templates take their theme from @stackra/tokens and ship their own copy of the app icons", () => {
  const TOKENS_DIR = fileURLToPath(
    new URL("../../../../../../../../packages/design-system/tokens/", import.meta.url),
  );
  const BRAND = fileURLToPath(
    new URL("../../../../../../../../apps/docs/src/assets/brand/", import.meta.url),
  );
  const wildcards = Object.entries(
    (
      JSON.parse(readFileSync(join(TOKENS_DIR, "package.json"), "utf8")) as {
        exports: Record<string, string>;
      }
    ).exports,
  ).filter(([key]) => key.endsWith("/*"));
  // Resolves `@stackra/tokens/<subpath>` through the package's wildcard exports, as Tailwind and Metro do.
  const tokensFile = (ref: string): void => {
    const sub = `./${ref.slice("@stackra/tokens/".length)}`;
    const [key, target] = wildcards.find(([k]) => sub.startsWith(k.slice(0, -1))) ?? [];
    assert.ok(key, `no @stackra/tokens export for ${ref}`);
    // Node substitutes every `*` in an export target, not only the first.
    const file = join(TOKENS_DIR, (target ?? "").replaceAll("*", sub.slice(key.length - 1)));
    assert.ok(existsSync(file), `tokens file missing: ${ref}`);
  };
  const sameBytes = (dest: string, f: string, original: string): void =>
    assert.ok(readFileSync(join(dest, f)).equals(readFileSync(join(BRAND, original))), f);

  const web = render("app:console", "admin").dest;
  assert.equal(json(web, "package.json").dependencies?.["@stackra/tokens"], "workspace:*");
  const styles = readText(web, "src/styles/app.css");
  assert.deepEqual(tokenRefs(styles), [
    "@stackra/tokens/fonts/fonts.css",
    "@stackra/tokens/themes/stackra/web.css",
  ]);
  tokenRefs(styles).forEach(tokensFile);
  assert.ok(existsSync(join(web, "public/favicon.svg")));

  const mobile = render("app:mobile", "sample").dest;
  assert.equal(json(mobile, "package.json").dependencies?.["@stackra/tokens"], "workspace:*");
  const global = readText(mobile, "src/styles/global.css");
  assert.deepEqual(tokenRefs(global), ["@stackra/tokens/themes/stackra/native.css"]);
  tokenRefs(global).forEach(tokensFile);
  const icons = [...readText(mobile, "app.json").matchAll(/"\.\/(assets\/[^"]+)"/g)].map(
    (m) => m[1] ?? "",
  );
  assert.equal(icons.length, 4); // icon, adaptive foreground, light and dark splash
  for (const icon of icons) {
    const original = icon.includes("st-tile") ? "splash" : "app-icon";
    sameBytes(mobile, icon, `${original}/${icon.slice("assets/".length)}`);
  }

  const desktop = render("app:desktop", "studio").dest;
  assert.equal(json(desktop, "package.json").devDependencies?.["@stackra/tokens"], "workspace:*");
  const builder = readText(desktop, "electron-builder.yml");
  assert.equal([...builder.matchAll(/icon: assets\/app-icon-1024\.png/g)].length, 3); // mac, win, linux
  sameBytes(desktop, "assets/app-icon-1024.png", "app-icon/app-icon-light-1024.png");

  const docs = render("app:docs", "handbook").dest;
  assert.match(readText(docs, "src/config/docs.config.ts"), /primary: "#0B0D0F"/);
  assert.equal(
    readText(docs, "src/assets/logo/light.svg"),
    readFileSync(join(BRAND, "logos/stackra-wordmark-light.svg"), "utf8"),
  );
  for (const dest of [web, mobile, desktop, docs])
    for (const f of ["package.json", "README.md"])
      assert.ok(!readText(dest, f).includes("@stackra/brand"), f);
});

/** The v3 member root (ADR 0294 R12): no authored entry, barrel or generated contract in what the scaffold writes. */
const assertV3Root = (files: readonly string[]): void => {
  assert.ok(files.includes("stackra.config.ts"), "stackra.config.ts missing");
  assert.ok(!files.some((f) => /(^|\/)main\.tsx?$/.test(f)), "authored main.ts");
  assert.ok(!files.some((f) => /(^|\/)index\.tsx?$/.test(f)), "authored barrel");
  assert.ok(!files.includes("stackra.manifest.json"), "gen writes the manifest");
};

// @covers sta-347:FR-001 sta-347:FR-003 sta-347:P-001 sta-347:P-002
test("a package is the v3 shape: entries by folder, exports naming files, no barrels", () => {
  const { dest, files } = render("package", "billing-core", { category: "data" });
  assertV3Root(files);
  for (const f of [
    "src/config/billing-core.config.ts",
    "src/config/__tests__/billing-core.config.test.ts",
    "src/contracts/README.md",
    "src/core/README.md",
    "src/node/billing-core.module.ts",
    "src/node/__tests__/billing-core.module.test.ts",
    "src/testing/README.md",
    "assets/public/.gitkeep",
    "assets/lang/.gitkeep",
  ])
    assert.ok(files.includes(f), `${f} missing`);
  for (const absent of ["src/react", "src/native", "src/node/database", "config/", "resources/"])
    assert.ok(!files.some((f) => f.startsWith(absent)), `${absent} written without asking`);

  const pkg = json(dest, "package.json");
  // `.` exports the config class so a host can subclass it (ADR 0294 d19, the STA-347 decision).
  assert.deepEqual(pkg.exports, {
    ".": {
      "@stackra/source": "./src/config/billing-core.config.ts",
      types: "./dist/index.d.mts",
      default: "./dist/index.mjs",
    },
    "./node": {
      "@stackra/source": "./src/node/billing-core.module.ts",
      types: "./dist/node.d.mts",
      default: "./dist/node.mjs",
    },
    "./assets/*": "./assets/*",
  });
  for (const target of Object.values(pkg.exports as Record<string, unknown>).filter(
    (t): t is Record<string, string> => typeof t === "object",
  ))
    assert.ok(
      files.includes((target["@stackra/source"] ?? "").slice(2)),
      "an export names a missing file",
    );
  assert.deepEqual(Object.keys(pkg.imports ?? {}), [
    "#contracts/*",
    "#config/*",
    "#core/*",
    "#node/*",
    "#testing/*",
    "#stackra/*",
  ]);
  assert.equal(pkg.sideEffects, false);
  for (const f of ["dist", "assets", "stackra.manifest.json"])
    assert.ok(pkg.files?.includes(f), `files lacks ${f}`);
  // Gen writes the build and test configs from the exports (ADR 0295 decision 5); none is authored.
  for (const config of ["tsdown.config.ts", "vitest.config.ts"])
    assert.ok(!files.includes(config), `${config} authored`);
  // The config and the root module are their kinds, with the packages that declare them (STA-1954).
  assert.match(
    readFileSync(join(dest, "src/config/billing-core.config.ts"), "utf8"),
    /extends Config\(\{ schema: BillingCoreOptions \}\)/,
  );
  assert.match(
    readFileSync(join(dest, "src/node/billing-core.module.ts"), "utf8"),
    /extends Module\(\{ imports: \[\] \}\)/,
  );
  assert.ok(
    files.includes("src/core/schemas/billing-core-options.schema.ts"),
    "options schema missing",
  );
  for (const dep of ["@stackra/config", "@stackra/container", "@stackra/validation", "zod"])
    assert.ok(dep in (pkg.dependencies ?? {}), `${dep} undeclared`);
  assert.equal(
    json<Config>(dest, "tsconfig.json").extends,
    "@stackra/typescript-config/decorators",
  );
});

// @covers sta-347:FR-003 sta-347:P-002
test("--entries adds react and native folders and aliases; --data adds the module's database folders", () => {
  const { dest, files } = render("package", "cache", {
    category: "runtime",
    entries: "native,contracts,react",
    data: true,
  });
  for (const f of [
    "src/react/README.md",
    "src/native/README.md",
    "src/node/database/migrations/README.md",
    "src/node/database/factories/README.md",
    "src/node/database/seeders/README.md",
  ])
    assert.ok(files.includes(f), `${f} missing`);
  const pkg = json(dest, "package.json");
  assert.deepEqual(Object.keys(pkg.exports as object), [".", "./node", "./assets/*"]);
  assert.ok("#react/*" in (pkg.imports ?? {}) && "#native/*" in (pkg.imports ?? {}));
});

// @covers sta-3669
test("a UI package has the console, landing and native entries, each with its part, test and export", () => {
  const { dest, rel, files } = render("ui-package", "billing-ui");
  // `experience` without --category; no root module, config class or authored barrel: the entries are the package.
  assert.equal(rel, "packages/experience/billing-ui");
  assertV3Root(files);
  for (const f of [
    "README.md",
    "AGENTS.md",
    "tsdown.config.ts",
    "vitest.config.ts",
    "src/console.tsx",
    "src/landing.tsx",
    "src/native.tsx",
    "src/__tests__/console.test.tsx",
    "src/__tests__/landing.test.tsx",
    "src/__tests__/native.test.ts",
    "src/core/constants/billing-ui-messages.constant.ts",
    "src/core/functions/billing-ui-messages-for.function.ts",
    "src/core/functions/__tests__/billing-ui-messages-for.function.test.ts",
    "src/core/types/billing-ui-messages.type.ts",
    "src/core/types/console-shell.type.ts",
    "src/core/types/landing-site.type.ts",
    "src/core/types/mobile-app.type.ts",
    "src/react/billing-ui-console-page/billing-ui-console-page.tsx",
    "src/react/billing-ui-console-page/__tests__/billing-ui-console-page.test.tsx",
    "src/react/billing-ui-landing-section/billing-ui-landing-section.tsx",
    "src/react/billing-ui-landing-section/__tests__/billing-ui-landing-section.test.tsx",
    "src/native/billing-ui-screen/billing-ui-screen.tsx",
  ])
    assert.ok(files.includes(f), `${f} missing`);
  for (const absent of ["src/node/", "src/config/", "src/contracts/", "src/testing/"])
    assert.ok(!files.some((f) => f.startsWith(absent)), `${absent} written`);

  const pkg = json(dest, "package.json");
  // One export per entry, each naming its one file (ADR 0025 shape), which a line's build reads (`./<surface>`).
  assert.deepEqual(pkg.exports, {
    "./console": {
      "@stackra/source": "./src/console.tsx",
      types: "./dist/console.d.mts",
      default: "./dist/console.mjs",
    },
    "./landing": {
      "@stackra/source": "./src/landing.tsx",
      types: "./dist/landing.d.mts",
      default: "./dist/landing.mjs",
    },
    "./native": {
      "@stackra/source": "./src/native.tsx",
      types: "./dist/native.d.mts",
      default: "./dist/native.mjs",
    },
    "./assets/*": "./assets/*",
  });
  assert.deepEqual(Object.keys(pkg.imports ?? {}), [
    "#core/*",
    "#react/*",
    "#native/*",
    "#stackra/*",
  ]);
  assert.deepEqual(pkg.stackra?.runtimes, ["isomorphic", "browser", "react-native"]);
  assert.equal(pkg.stackra?.category, "experience");
  assert.equal(pkg.dependencies?.["@stackra/ui"], "workspace:*");
  assert.equal(pkg.peerDependencies?.["react-router"], "catalog:frontend");
  assert.equal(pkg.peerDependencies?.["react-native"], "catalog:mobile");
  // The tsdown entries are the exports, through {{ENTRIES}}.
  assert.match(
    readText(dest, "tsdown.config.ts"),
    /library\(\{ "console": "src\/console\.tsx", "landing": "src\/landing\.tsx", "native": "src\/native\.tsx" \}\)/,
  );
  // Every word in English and Arabic, named from the package (camelCase function, CONSTANT_CASE constant).
  const messages = readText(dest, "src/core/constants/billing-ui-messages.constant.ts");
  assert.match(messages, /export const BILLING_UI_MESSAGES/);
  assert.match(messages, /\bar: \{/);
  assert.match(
    readText(dest, "src/console.tsx"),
    /billingUiMessagesFor\(shell\.record\.locales\.default\)/,
  );
  // The native screen name is one the mobile line accepts: lower-case letters, digits and hyphens.
  assert.match(readText(dest, "src/native.tsx"), /name: "billing-ui"/);
  // Free components only, from the runtime's own entry of @stackra/ui.
  for (const f of files.filter((file) => /\.tsx?$/.test(file))) {
    const text = readText(dest, f);
    assert.ok(!/@heroui-pro|@stackra-pro\//.test(text), `${f}: a Pro import`);
    if (f.startsWith("src/native/")) assert.ok(!text.includes("@stackra/ui/react"), f);
    if (f.startsWith("src/react/")) assert.ok(!text.includes("@stackra/ui/native"), f);
  }
});

// @covers sta-3669
test("a UI package made with some entries has only those: no landing part, alias or peer it did not ask for", () => {
  const { dest, files } = render("ui-package", "kiosk-ui", { entries: "console" });
  assert.ok(files.includes("src/console.tsx"));
  for (const absent of [
    "src/landing.tsx",
    "src/native.tsx",
    "src/native/",
    "src/react/kiosk-ui-landing",
  ])
    assert.ok(!files.some((f) => f.startsWith(absent)), `${absent} written`);
  const pkg = json(dest, "package.json");
  assert.deepEqual(Object.keys(pkg.exports as object), ["./console", "./assets/*"]);
  assert.deepEqual(Object.keys(pkg.imports ?? {}), ["#core/*", "#react/*", "#stackra/*"]);
  assert.deepEqual(pkg.stackra?.runtimes, ["isomorphic", "browser"]);
  assert.ok(!("react-native" in (pkg.peerDependencies ?? {})), "react-native peer without native");

  const native = render("ui-package", "till-ui", { entries: ["native"] });
  const nativePkg = json(native.dest, "package.json");
  assert.deepEqual(Object.keys(nativePkg.exports as object), ["./native", "./assets/*"]);
  assert.deepEqual(Object.keys(nativePkg.imports ?? {}), ["#core/*", "#native/*", "#stackra/*"]);
  assert.deepEqual(nativePkg.stackra?.runtimes, ["isomorphic", "react-native"]);
  assert.ok(
    !("react-router" in (nativePkg.peerDependencies ?? {})),
    "react-router peer without console",
  );
});

// @covers sta-347:FR-004 sta-347:P-003
test("apps come out in the v3 shape: config, root module, route folders, config classes; docs has no module", () => {
  const appFiles: Record<string, string[]> = {
    "app:console": [
      "src/admin.module.ts",
      "src/__tests__/admin.module.test.ts",
      "src/routes/home/home.route.ts",
      "src/routes/home/home.tsx",
      "src/routes/home/__tests__/home.test.tsx",
      "src/components/panel-shell/index.ts",
      "src/styles/app.css",
    ],
    "app:mobile": [
      "src/sample.module.ts",
      "src/config/chrome.config.ts",
      "src/routes/home/home.route.ts",
      "src/routes/item/item.tsx",
      "src/routes/settings/settings.route.ts",
      "src/components/screen/index.ts",
      "src/styles/global.css",
    ],
    "app:desktop": ["src/studio.module.ts", "src/__tests__/studio.module.test.ts"],
  };
  const names: Record<string, string> = {
    "app:console": "admin",
    "app:mobile": "sample",
    "app:desktop": "studio",
  };
  for (const [kind, expected] of Object.entries(appFiles)) {
    const { dest, files } = render(kind, names[kind] ?? "");
    for (const f of ["stackra.config.ts", ...expected])
      assert.ok(files.includes(f), `${kind}: ${f}`);
    for (const retired of [
      "src/screens/",
      "src/components/ui/",
      // Content never sits on glass (STA-457); the native header and tabs carry it.
      "src/components/glass/",
      "src/routes.tsx",
      "src/styles.css",
    ])
      assert.ok(!files.some((f) => f.startsWith(retired)), `${kind}: ${retired}`);
    // No glass panel means no blur and no glass view in the app's own dependencies (STA-457).
    const { dependencies = {} } = json(dest, "package.json");
    for (const glass of ["expo-blur", "expo-glass-effect"])
      assert.ok(!(glass in dependencies), `${kind}: ${glass}`);
    // Beside the root module, src/ holds only the stand-ins gen replaces; the entry is marked (ADR 0294 d14).
    const STAND_INS = new Set([
      "src/main.ts",
      "src/main.tsx",
      "src/app.tsx",
      "src/window-options.ts",
    ]);
    for (const f of files.filter((file) => /^src\/[^/]+(?<!\.d)\.tsx?$/.test(file)))
      assert.ok(f === `src/${names[kind]}.module.ts` || STAND_INS.has(f), `${kind}: ${f}`);
    const entry = files.find((f) => /^src\/main\.tsx?$/.test(f));
    // Accepted stand-in: the removal trigger is STA-339, when gen writes the entries.
    assert.match(
      readFileSync(join(dest, entry ?? ""), "utf8"),
      /shortcut: authored until stackra gen writes[^\n]*STA-339/,
    );
  }
  // The docs app (ADR 0002, 2026-10-27 amendment): member files at the root, pages in src/docs, no docs.json, no module.
  const rendered = render("app:docs", "handbook");
  const docs = rendered.files;
  for (const f of ["stackra.config.ts", "src/config/docs.config.ts", "src/docs/index.mdx"])
    assert.ok(docs.includes(f), `app:docs: ${f}`);
  // Its lint builds the site too, so it waits for the member's build: run together, the two raced on .stackra/site.
  const turbo = json<{ tasks?: { lint?: { dependsOn?: string[] } } }>(rendered.dest, "turbo.jsonc");
  assert.ok(turbo.tasks?.lint?.dependsOn?.includes("build"), "app:docs: lint must depend on build");
  assert.ok(
    !docs.some(
      (f) => f.endsWith(".module.ts") || f.endsWith("docs.json") || /^src\/.*README\.md$/.test(f),
    ),
  );
});

test("parseEntries", () => {
  assert.deepEqual(parseEntries("none"), []);
  assert.deepEqual(parseEntries(""), []);
  assert.deepEqual(parseEntries("native, contracts, react"), ["react", "native"]);
  assert.deepEqual(parseEntries(ENTRY_NAMES), OPTIONAL_ENTRY_NAMES);
  assert.throws(() => parseEntries("ui"), /unknown entry "ui"/);
  assert.throws(() => parseEntries("devtools"), /unknown entry "devtools"/);
});

test("description is JSON-escaped and the target repo's LICENSE is copied", () => {
  const { dest } = render("package", "esc", { category: "data" });
  assert.equal(json(dest, "package.json").description, 'Say "hi".');
  assert.deepEqual(
    readFileSync(join(dest, "LICENSE")),
    readFileSync(new URL("../../../../../../../../LICENSE", import.meta.url)),
  );
  const root = tmp();
  writeFileSync(join(root, "LICENSE"), "Proprietary.\n");
  const other = scaffold({
    kind: "package",
    name: "billing",
    category: "data",
    description: "Billing.",
    summary: "Reach for it in tests.",
    root,
    format: false,
  });
  assert.equal(readFileSync(join(other.dest, "LICENSE"), "utf8"), "Proprietary.\n");
  const svc = scaffold({
    kind: "app:console",
    name: "billing",
    description: "Billing.",
    summary: "Reach for it in tests.",
    root,
    format: false,
  });
  assert.ok(!existsSync(join(svc.dest, "LICENSE")));
});

/** An app root like `stackra create` writes, with the given licence, rendering from this checkout's templates. */
function appRoot(license: string, licenceText?: string): string {
  const home = tmp();
  mkdirSync(join(home, "tools/scaffold"), { recursive: true });
  symlinkSync(
    fileURLToPath(new URL("../../../../../../../../tools/scaffold/templates", import.meta.url)),
    join(home, "tools/scaffold/templates"),
  );
  writeFileSync(
    join(home, "package.json"),
    `${JSON.stringify({ name: "min", license, stackra: { scope: "@min" } })}\n`,
  );
  if (licenceText !== undefined) writeFileSync(join(home, "LICENSE"), licenceText);
  return home;
}

// R3 of the 0.34.0 CLI test matrix: `new package --entries` in an UNLICENSED app wrote an MIT package with no
// LICENSE (none to copy), which the app's structure rule refused.
test("a package in an app follows the app's licence, with a LICENSE only when the app has one", () => {
  const options = {
    kind: "package",
    category: "data",
    description: "Kit.",
    summary: "Reach for it in tests.",
    format: false,
  };
  const unlicensed = appRoot("UNLICENSED");
  const kit = scaffold({ ...options, name: "kit-d", home: unlicensed, root: unlicensed });
  assert.ok(!kit.files.includes("LICENSE"));
  assert.ok(!existsSync(join(kit.dest, "LICENSE")));
  assert.equal(json(kit.dest, "package.json").name, "@min/kit-d");
  assert.equal(json(kit.dest, "package.json").license, "UNLICENSED");

  const isc = appRoot("ISC", "ISC licence text.\n");
  const other = scaffold({ ...options, name: "kit-e", home: isc, root: isc });
  assert.ok(other.files.includes("LICENSE"));
  assert.equal(readFileSync(join(other.dest, "LICENSE"), "utf8"), "ISC licence text.\n");
  assert.equal(json(other.dest, "package.json").license, "ISC");
});

// `--repo <an UNLICENSED app>` run from this checkout: the app states its licence, so the member never borrows this
// workspace's MIT text, which the app's structure rule would refuse as "LICENSE differs from the root LICENSE".
test("a package rendered into an app from another workspace never takes that workspace's LICENSE", () => {
  const unlicensed = appRoot("UNLICENSED");
  const kit = scaffold({
    kind: "package",
    name: "kit-f",
    category: "data",
    description: "Kit.",
    summary: "Reach for it in tests.",
    root: unlicensed,
    format: false,
  });
  assert.ok(!kit.files.includes("LICENSE"));
  assert.ok(!existsSync(join(kit.dest, "LICENSE")));
  assert.equal(json(kit.dest, "package.json").license, "UNLICENSED");
});

test("next free port skips taken ones", () => {
  const root = tmp();
  const a = scaffold({
    kind: "app:console",
    name: "one",
    description: "One.",
    summary: "Reach for it in tests.",
    root,
    format: false,
  });
  assert.match(readFileSync(join(a.dest, "package.json"), "utf8"), /--port 3710/);
  const b = scaffold({
    kind: "app:console",
    name: "two",
    description: "Two.",
    summary: "Reach for it in tests.",
    root,
    format: false,
  });
  assert.match(readFileSync(join(b.dest, "package.json"), "utf8"), /--port 3711/);
});

test("dry run writes nothing", () => {
  const root = tmp();
  const { dest, files } = scaffold({
    kind: "app:console",
    name: "dry",
    description: "Dry.",
    summary: "Reach for it in tests.",
    root,
    dryRun: true,
  });
  assert.ok(files.includes("package.json"));
  assert.ok(!existsSync(dest));
});

test("rejections", () => {
  const root = tmp();
  const bad = (o: object, re: RegExp): void =>
    assert.throws(
      () =>
        scaffold({
          kind: "app:console",
          name: "ok",
          root,
          format: false,
          description: "Ok.",
          summary: "Use it.",
          ...o,
        }),
      re,
    );
  bad({ kind: "package", name: "Bad_Name", category: "data" }, /invalid name/);
  bad({ kind: "package", name: "ok" }, /--category is required/);
  bad({ kind: "package", name: "ok", category: "nope" }, /--category/);
  bad({ kind: "package", name: "ok", category: "data", entries: "web" }, /unknown entry/);
  bad({ kind: "app:console", name: "ok", data: true }, /--data applies to package only/);
  // A UI package picks from its own entries, at least one, and owns no database folders.
  bad(
    { kind: "ui-package", name: "ok", entries: "react" },
    /unknown entry "react" — one of: console/,
  );
  bad({ kind: "ui-package", name: "ok", entries: "none" }, /at least one entry/);
  bad({ kind: "ui-package", name: "ok", data: true }, /--data applies to package only/);
  bad({ kind: "ui-package", name: "ok", category: "nope" }, /--category/);
  bad({ kind: "nope", name: "ok" }, /unknown kind/);
  bad({ kind: "app-next", name: "ok" }, /unknown kind/);
  bad({ kind: "app:mobile", name: "my-app" }, /hyphens/);
  bad({ kind: "app:console", name: "ok", root: join(root, "missing") }, /not a directory/);
  // No placeholder description: every kind needs one sentence (no TODO in generated output).
  for (const description of [undefined, "", "  "])
    bad({ kind: "app:console", name: "ok", description }, /--description is required/);
  bad({ kind: "package", name: "ok", category: "data", description: undefined }, /--description/);
  scaffold({
    kind: "app:console",
    name: "dup",
    description: "Dup.",
    summary: "Use it.",
    root,
    format: false,
  });
  for (const summary of [undefined, " ", "Ok."])
    bad({ kind: "app:console", name: "ok", summary }, /--summary is required/);
  bad({ kind: "app:console", name: "dup" }, /already exists/);
  // The 14 categories (settlement Q3.2, ADR 0302 adds design-system, then connectors); tooling is a separate tier, not a category.
  assert.equal(CATEGORY_NAMES.length, 14);
});

test("copies images, fonts and documents byte for byte, and fills every other template file", () => {
  for (const file of [
    "a.png",
    "a.jpg",
    "a.JPEG",
    "a.gif",
    "a.webp",
    "a.avif",
    "a.ico",
    "a.woff",
    "a.woff2",
    "a.ttf",
    "a.otf",
    "a.pdf",
  ])
    assert.ok(BINARY_RE.test(file), file);
  for (const file of ["a.svg", "a.ts", "a.json", "a.css", "pdf.md"])
    assert.ok(!BINARY_RE.test(file), file);
});
