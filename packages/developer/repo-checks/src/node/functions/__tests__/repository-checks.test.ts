/**
 * Stackra file contract:
 * Purpose: unit tests of the repository structure checks moved from tools/scripts/validate-repository.mjs: member
 *          manifests, required files, exports, services, test placement, JSON vs JSONC, the runway schemas and files,
 *          YAML flow maps, imports and the Expo form factor. The cases are the script's own, unchanged, plus the
 *          ones later rules added (an UNLICENSED member of a product repository with no root LICENSE needs none; a
 *          telemetry vendor SDK only in its driver package, STA-3950).
 * Boundary: test only; pure functions, no disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the ADRs each check names.
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { checkExports } from "#node/functions/check-exports.function";
import { checkImports } from "#node/functions/check-imports.function";
import { checkIosFormFactor } from "#node/functions/check-ios-form-factor.function";
import { checkJsonConfigs } from "#node/functions/check-json-configs.function";
import { checkMemberFiles } from "#node/functions/check-member-files.function";
import { checkMember } from "#node/functions/check-member.function";
import { checkRunwayFiles } from "#node/functions/check-runway-files.function";
import { checkRunwaySchemas } from "#node/functions/check-runway-schemas.function";
import { checkService } from "#node/functions/check-service.function";
import { checkTestPlacement } from "#node/functions/check-test-placement.function";
import { checkWindowSizing } from "#node/functions/check-window-sizing.function";
import { checkYamlFlowMaps } from "#node/functions/check-yaml-flow-maps.function";
import { expectedName } from "#node/functions/expected-name.function";
import { isExpoAppConfig } from "#node/functions/is-expo-app-config.function";
import { isMemberSource } from "#node/functions/is-member-source.function";
import { isRepoOwnedYaml } from "#node/functions/is-repo-owned-yaml.function";
import { isRunwayFile } from "#node/functions/is-runway-file.function";
import { isV2Service } from "#node/functions/is-v2-service.function";
import { runwayKindOf } from "#node/functions/runway-kind-of.function";
import { serviceKeysOf } from "#node/functions/service-keys-of.function";
import { tierFor } from "#node/functions/tier-for.function";
import type { PackageManifest } from "#node/types/package-manifest.type";

const ok = {
  dir: "packages/foundation/container",
  pkg: { name: "@stackra/container", dependencies: { a: "catalog:", b: "workspace:*" } },
  turbo: { extends: ["//"], tags: ["tier:lib"] },
  tsconfig: { extends: "@stackra/typescript-config/library" },
};

test("a well-formed member has no findings", () => assert.deepEqual(checkMember(ok), []));

test("a literal version is a finding; a peer range is not", () => {
  const f = checkMember({
    ...ok,
    pkg: { ...ok.pkg, devDependencies: { x: "^1.0.0" }, peerDependencies: { react: ">=19" } },
  });
  assert.equal(f.length, 1);
  assert.match(f[0] ?? "", /devDependencies\.x/);
});

test("forbidden dependency, wrong name, wrong tier, foreign tsconfig", () => {
  const f = checkMember({
    dir: "apps/console",
    pkg: { name: "console", dependencies: { prisma: "catalog:" } },
    turbo: { extends: ["//"], tags: ["tier:lib"] },
    tsconfig: { extends: "../../tsconfig.base.json" },
  });
  assert.equal(f.length, 4);
});

test("dependencies replaced by Accepted ADRs are forbidden", () => {
  for (const dep of [
    "expo-router",
    "zustand",
    "@tanstack/store",
    "i18next",
    "react-i18next",
    "class-validator",
    "class-transformer",
    "meilisearch",
    "@opensearch-project/opensearch",
  ]) {
    const f = checkMember({ ...ok, pkg: { ...ok.pkg, devDependencies: { [dep]: "catalog:" } } });
    assert.deepEqual(f, [`devDependencies.${dep} is a forbidden dependency`], dep);
  }
});

test("a telemetry vendor SDK is allowed only in its driver package (ADR 0020, ADR 0147, STA-3950)", () => {
  const vendor = (dir: string, dep: string) =>
    checkMember({ ...ok, dir, pkg: { ...ok.pkg, dependencies: { [dep]: "catalog:" } } }).filter(
      (finding) => finding.includes("vendor SDK"),
    );
  for (const dep of [
    "@sentry/node",
    "pino",
    "winston",
    "dd-trace",
    "@opentelemetry/sdk-node",
    "posthog-node",
  ])
    assert.equal(vendor("packages/runtime/queue", dep).length, 1, dep);
  assert.deepEqual(vendor("packages/foundation/errors", "@sentry/node"), []);
  assert.deepEqual(vendor("packages/developer/vite-plugin", "@sentry/vite-plugin"), []);
  assert.deepEqual(vendor("packages/foundation/logger", "pino"), []);
  assert.deepEqual(vendor("packages/cross-cutting/analytics", "posthog-js"), []);
  // An OpenTelemetry API package is not an SDK, and a product repository is not held to Stackra's homes.
  assert.deepEqual(vendor("packages/runtime/queue", "@opentelemetry/api"), []);
  assert.deepEqual(
    checkMember({
      ...ok,
      dir: "apps/web",
      stackra: false,
      pkg: { ...ok.pkg, dependencies: { "@sentry/react": "catalog:" } },
    }).filter((finding) => finding.includes("vendor SDK")),
    [],
  );
});

test("the npm create initializer is the one unscoped member (ADR 0199, amendment of 2026-11-27)", () => {
  assert.equal(expectedName("packages/developer/create-stackra"), "create-stackra");
  assert.deepEqual(
    checkMember({
      ...ok,
      dir: "packages/developer/create-stackra",
      pkg: { ...ok.pkg, name: "create-stackra" },
    }).filter((m) => m.startsWith("package name")),
    [],
  );
  // Any other folder keeps its scope, a create-* name included.
  assert.equal(expectedName("packages/developer/create-other"), "@stackra/create-other");
});

test("the npmjs initializer's repository is the one that signs its npmjs provenance (stackra-inc/stackra, STA-2897)", () => {
  const dir = "packages/developer/create-stackra";
  const repositoryFindings = (url: string) =>
    checkMemberFiles({
      dir,
      pkg: {
        name: "create-stackra",
        description: "The initializer.",
        license: "MIT",
        sideEffects: false,
        exports: { "./package.json": "./package.json" },
        repository: { url, directory: dir },
        publishConfig: { access: "public", provenance: true },
      },
      files: ["README.md", "AGENTS.md", "CHANGELOG.md", "LICENSE"],
      agents: "## PII\n",
      licenseText: "MIT",
      rootLicense: "MIT",
    }).filter((m) => m.includes("repository"));
  assert.deepEqual(repositoryFindings("git+https://github.com/stackra-inc/stackra.git"), []);
  assert.deepEqual(repositoryFindings("git+https://github.com/figentra/stackra.git"), [
    'package.json repository must be { type: "git", url: "git+https://github.com/stackra-inc/stackra.git", directory } (ADR 0177)',
  ]);
});

test("no member is in the @stackra-pro scope: the Pro wrapper moved to figentra/stackra-pro (ADR 0461)", () => {
  assert.equal(expectedName("packages/design-system/ui-pro"), "@stackra/ui-pro");
  assert.equal(expectedName("packages/design-system/ui"), "@stackra/ui");
});

/** The Pro findings (HeroUI Pro and the @stackra-pro scope) of a member at `dir`. */
const pro = (dir: string, pkg: PackageManifest): string[] =>
  checkMember({ ...ok, dir, pkg }).filter((m) => /HeroUI Pro|Pro package/.test(m));

/** The Uniwind Pro findings of a member at `dir`. */
const uniwind = (dir: string): string[] =>
  checkMember({
    ...ok,
    dir,
    pkg: { name: "x", dependencies: { uniwind: "catalog:uniwind-pro" } },
  }).filter((m) => m.includes("Uniwind Pro"));

test("no member depends on @stackra-pro/* or HeroUI Pro, apps included (ADR 0461, ADR 0469)", () => {
  for (const dir of ["packages/design-system/ui", "apps/playground", "apps/mobile"])
    for (const field of ["dependencies", "devDependencies", "peerDependencies"] as const)
      assert.deepEqual(
        pro(dir, { name: "x", [field]: { "@stackra-pro/ui": "workspace:*" } } as PackageManifest),
        [
          `${field}.@stackra-pro/ui is a Pro package: it lives in figentra/stackra-pro, and no member here may depend on it (ADR 0461)`,
        ],
        `${dir} ${field}`,
      );
  assert.deepEqual(
    pro("apps/console", {
      name: "@figentra/console",
      dependencies: { "@stackra-pro/builder": "catalog:" },
    }),
    [
      "dependencies.@stackra-pro/builder is a Pro package: it lives in figentra/stackra-pro, and no member here may depend on it (ADR 0461)",
    ],
  );
  for (const dep of ["@heroui-pro/react", "heroui-native-pro"])
    for (const [dir, name] of [
      ["packages/design-system/ui", "@stackra/ui"],
      ["apps/playground", "@figentra/playground"],
    ] as const)
      assert.deepEqual(
        pro(dir, { name, devDependencies: { [dep]: "catalog:" } }),
        [`devDependencies.${dep} is HeroUI Pro: no member here may depend on it (ADR 0469)`],
        `${dir} ${dep}`,
      );
  // A free name that merely contains "pro" is not a Pro package.
  assert.deepEqual(
    pro("packages/data/x", {
      name: "@stackra/x",
      dependencies: { "@stackra/profile": "workspace:*" },
    }),
    [],
  );
  assert.deepEqual(uniwind("packages/design-system/ui"), [
    "dependencies.uniwind is Uniwind Pro: only apps may use catalog:uniwind-pro (ADR 0310)",
  ]);
  assert.deepEqual(uniwind("apps/mobile"), []);
});

const named = (dir: string, name: string): string[] =>
  checkMember({ ...ok, dir, pkg: { name } }).filter((m) => /package name/.test(m));

test("names follow placement: packages @stackra, apps @figentra, services @figentra/service-, workers @figentra/worker-", () => {
  assert.equal(named("workers/static", "@figentra/worker-static").length, 0);
  assert.equal(named("workers/static", "@figentra/static").length, 1);
  assert.equal(named("apps/console", "@figentra/console").length, 0);
  assert.equal(named("services/health", "@figentra/service-health").length, 0);
  assert.equal(named("packages/tooling/vitest", "@stackra/vitest-config").length, 0);
  assert.equal(named("packages/data/search", "@stackra/search").length, 0);
  assert.equal(named("packages/design-system/tokens", "@stackra/tokens").length, 0);
  assert.equal(named("services/health", "@stackra/service-health").length, 1);
  assert.equal(named("apps/docs", "@stackra/docs").length, 1);
  assert.equal(named("packages/data/search", "@figentra/search").length, 1);
});

test("tiers follow the directory", () => {
  assert.equal(tierFor("apps/docs"), "tier:app");
  assert.equal(tierFor("workers/static"), "tier:app");
  assert.equal(tierFor("packages/tooling/vitest"), "tier:config");
  assert.equal(tierFor("packages/data/search"), "tier:lib");
  assert.equal(tierFor("packages/design-system/ui"), "tier:lib");
  assert.equal(tierFor(""), null);
});

test("a shell line under templates/ is an app named @stackra/stackra-<name> (ADR 0481, amended 2026-12-04)", () => {
  assert.equal(tierFor("templates/console"), "tier:app");
  assert.equal(expectedName("templates/console"), "@stackra/stackra-console");
  assert.equal(tierFor("templates/console/src"), "unknown");
});

test("a shell line keeps core's MIT LICENSE although its tier is app (ADR 0481, amended 2026-12-04)", () => {
  const files = ["README.md", "AGENTS.md", "CHANGELOG.md", "LICENSE"];
  const pkg = { name: "@stackra/stackra-console", description: "the console line", license: "MIT" };
  const found = checkMemberFiles({
    dir: "templates/console",
    pkg,
    files,
    agents: "## PII\n",
    licenseText: "MIT",
    rootLicense: "MIT",
  });
  assert.deepEqual(found, []);
});

test("a deployed integration under packages/integrations is an app, by the owner's exception (STA-2936)", () => {
  assert.equal(tierFor("packages/integrations/shopify"), "tier:app");
  assert.equal(tierFor("packages/integrations/shopify/src"), "tier:lib");
  const integration = {
    dir: "packages/integrations/shopify",
    pkg: { name: "@acme/shopify", dependencies: { a: "catalog:" } },
    turbo: { extends: ["//"], tags: ["tier:app"] },
    tsconfig: { extends: "@stackra/typescript-config/app" },
    stackra: false,
  };
  assert.deepEqual(checkMember(integration), []);
  const files = ["README.md", "AGENTS.md", "CHANGELOG.md"];
  assert.deepEqual(
    checkMemberFiles({
      dir: integration.dir,
      pkg: { name: "@acme/shopify", description: "Shopify app." },
      files,
      agents: "# Shopify\n\n## PII\n\nNone.\n",
      stackra: false,
    }),
    [],
  );
});

test("a service inside a product folder keeps its product's name and its own key (STA-2936)", () => {
  assert.deepEqual(
    checkMember({
      dir: "services/academy/people",
      pkg: { name: "@acme/people", dependencies: { a: "catalog:" } },
      turbo: { extends: ["//"], tags: ["tier:service"] },
      tsconfig: { extends: "@stackra/typescript-config/service" },
      stackra: false,
    }),
    [],
  );
  assert.deepEqual(
    serviceKeysOf(["apps/console", "services/health", "services/academy/people", "services/a/b/c"]),
    ["health", "people"],
  );
});

const filesOk = {
  dir: "packages/data/search",
  pkg: {
    description: "x",
    license: "MIT",
    sideEffects: false,
    repository: {
      type: "git",
      url: "git+https://github.com/stackra-inc/stackra.git",
      directory: "packages/data/search",
    },
    publishConfig: { access: "public", provenance: true },
    exports: {
      ".": {
        "@stackra/source": "./src/index.ts",
        types: "./dist/index.d.mts",
        default: "./dist/index.mjs",
      },
      "./c": "./c.json",
    },
  },
  files: ["README.md", "AGENTS.md", "CHANGELOG.md", "LICENSE"],
  agents: "# A\n\n## PII\n",
  licenseText: "L",
  rootLicense: "L",
};

test("a complete member has no file findings", () =>
  assert.deepEqual(checkMemberFiles(filesOk), []));

test("every library needs publishConfig access public and provenance true (ADR 0453)", () => {
  const missing: PackageManifest["publishConfig"][] = [
    undefined,
    { access: "public" },
    { provenance: true },
    { access: "restricted", provenance: true },
  ];
  for (const publishConfig of missing)
    assert.equal(
      checkMemberFiles({ ...filesOk, pkg: { ...filesOk.pkg, publishConfig } }).length,
      1,
    );
});

test("a member's publishConfig names no registry: the release workflow's input sets it (ADR 0453)", () => {
  const pinned = {
    ...filesOk.pkg,
    publishConfig: {
      access: "public",
      provenance: true,
      registry: "https://npm.stackra.figentra.com/",
    },
  };
  assert.deepEqual(checkMemberFiles({ ...filesOk, pkg: pinned }), [
    'package.json publishConfig must be { "access": "public", "provenance": true } with no registry (ADR 0453)',
  ]);
});

test("a library's repository.url is stackra-inc/stackra, the repository npm provenance is signed from", () => {
  const moved = {
    ...filesOk.pkg,
    repository: {
      type: "git",
      url: "git+https://github.com/figentra/stackra.git",
      directory: filesOk.dir,
    },
  };
  assert.deepEqual(checkMemberFiles({ ...filesOk, pkg: moved }), [
    'package.json repository must be { type: "git", url: "git+https://github.com/stackra-inc/stackra.git", directory } (ADR 0177)',
  ]);
});

test("missing files, PII, license drift, manifest hygiene", () => {
  const f = checkMemberFiles({
    ...filesOk,
    files: ["README.md", "AGENTS.md", "LICENSE"],
    agents: "# A",
    licenseText: "other",
    pkg: { description: " ", license: "UNLICENSED", exports: { ".": "./dist/index.js" } },
  });
  assert.equal(f.length, 9); // the replaced manifest also lacks repository and publishConfig
});

test("an @figentra-oss member keeps its own open-source LICENSE in a product repository", () => {
  const widget = { ...filesOk, licenseText: "MIT", rootLicense: "Proprietary", stackra: false };
  const check = (name: string) => checkMemberFiles({ ...widget, pkg: { ...filesOk.pkg, name } });
  assert.deepEqual(check("@figentra-oss/pay-widget"), []);
  assert.deepEqual(check("@figentra/pay-sdk"), ["LICENSE differs from the root LICENSE"]);
});

// R3 of the 0.34.0 CLI test matrix: `stackra create --license UNLICENSED` writes no root LICENSE, so `stackra new
// package` has none to copy, and `stackra check` refused the package for "LICENSE missing".
test("an UNLICENSED member of a product repository with no root LICENSE needs no LICENSE", () => {
  const member = {
    ...filesOk,
    dir: "packages/data/kit-a",
    pkg: { name: "@min/kit-a", description: "x", license: "UNLICENSED" },
    files: ["README.md", "AGENTS.md", "CHANGELOG.md"],
    licenseText: undefined,
    rootLicense: undefined,
    stackra: false,
  };
  assert.deepEqual(checkMemberFiles(member), []);
  // A LICENSE it keeps anyway is not refused: the rule only stops demanding one.
  assert.deepEqual(checkMemberFiles({ ...member, files: [...member.files, "LICENSE"] }), []);
  // The member still needs one when it states another licence, when the root has one, and in this repository.
  assert.deepEqual(checkMemberFiles({ ...member, pkg: { ...member.pkg, license: "MIT" } }), [
    "LICENSE missing",
  ]);
  assert.deepEqual(checkMemberFiles({ ...member, rootLicense: "L" }), ["LICENSE missing"]);
  assert.ok(checkMemberFiles({ ...member, stackra: true }).includes("LICENSE missing"));
});

test("apps and services are UNLICENSED with no LICENSE file (ADR 0195)", () => {
  const app = { dir: "apps/console", pkg: { description: "x", license: "UNLICENSED" } };
  assert.deepEqual(
    checkMemberFiles({ ...filesOk, ...app, files: ["README.md", "AGENTS.md", "CHANGELOG.md"] }),
    [],
  );
  assert.equal(checkMemberFiles({ ...filesOk, ...app }).length, 1);
  assert.equal(
    checkMemberFiles({
      ...filesOk,
      dir: "services/health",
      files: ["README.md", "AGENTS.md", "CHANGELOG.md"],
    }).length,
    1,
  );
});

test("sideEffects and exports rules apply to tier:lib only", () => {
  const pkg = { description: "x", license: "MIT", exports: "./dist/a.js" };
  assert.deepEqual(
    checkMemberFiles({
      ...filesOk,
      dir: "apps/console",
      pkg: { ...pkg, license: "UNLICENSED" },
      files: ["README.md", "AGENTS.md", "CHANGELOG.md"],
    }),
    [],
  );
  assert.deepEqual(checkMemberFiles({ ...filesOk, dir: "packages/tooling/vitest", pkg }), []);
});

/** The package-name findings among `findings`. */
const packageNameFindings = (findings: string[]): string[] =>
  findings.filter((finding) => finding.startsWith("package name"));

test("a product repository keeps its own names, licence and publish settings (ADR 0349, ADR 0453)", () => {
  const pkg = {
    name: "@figentra/acme-example",
    description: "x",
    license: "UNLICENSED",
    sideEffects: ["./src/landing.ts"],
  };
  assert.deepEqual(
    checkMemberFiles({ ...filesOk, dir: "packages/application/example", pkg, stackra: false }),
    [],
  );
  const member = { dir: "packages/application/example", pkg: { name: pkg.name } };
  assert.equal(packageNameFindings(checkMember(member)).length, 1);
  assert.deepEqual(packageNameFindings(checkMember({ ...member, stackra: false })), []);
});

test("a docs package sits at docs/ with no tier, turbo or tsconfig, and is UNLICENSED (ADR 0514)", () => {
  const pkg = { name: "@figentra/pay-docs", description: "Pay docs.", stackra: { kind: "docs" } };
  assert.deepEqual(checkMember({ dir: "docs", pkg, stackra: false }), []);
  assert.deepEqual(checkMember({ dir: "apps/docs", pkg, stackra: false }), [
    "a docs package lives at docs/, not apps/docs/ (ADR 0514)",
  ]);
  const files = ["README.md", "AGENTS.md", "CHANGELOG.md", "content"];
  assert.deepEqual(
    checkMemberFiles({ dir: "docs", pkg, files, agents: "# A\n\n## PII\n", stackra: false }),
    [],
  );
});

test("checkExports: ADR 0025 dist shape with @stackra/source first; strings are static assets", () => {
  const good = {
    "@stackra/source": "./src/a/index.ts",
    types: "./dist/a.d.mts",
    default: "./dist/a.mjs",
  };
  assert.deepEqual(
    checkExports({ "./a": good, "./tokens.css": "./src/t.css", "./resources/*": "./resources/*" }),
    [],
  );
  assert.equal(
    checkExports({
      ".": { types: good.types, "@stackra/source": good["@stackra/source"], default: good.default },
    }).length,
    1,
  );
  assert.equal(checkExports({ ".": { types: "./src/a.ts", default: "./src/a.ts" } }).length, 3);
  assert.equal(checkExports({ ".": "./src/index.ts" }).length, 1);
  assert.equal(checkExports("./dist/index.mjs").length, 1);
  assert.deepEqual(checkExports(undefined), []);
});

test("checkExports: an Expo module's ./app.plugin.js stays a root CommonJS file", () => {
  assert.deepEqual(checkExports({ "./app.plugin.js": { default: "./app.plugin.js" } }), []);
  assert.equal(checkExports({ "./plugin.js": { default: "./plugin.js" } }).length, 3);
});

// @covers sta-347:FR-005 sta-347:P-004
test("transition: a v2 service keeps src/main.ts and an existing stackra.module (until STA-344)", () => {
  const dir = "services/notes";
  const pkg = { stackra: { module: "./src/notes.module.ts" } };
  assert.equal(isV2Service(["src/main.ts"]), true);
  assert.deepEqual(checkService({ dir, pkg, paths: ["src/main.ts", "src/notes.module.ts"] }), []);
  assert.deepEqual(checkService({ dir, pkg: {}, paths: ["src/main.ts"] }), [
    'package.json has no "stackra": { "module": "./src/<name>.module.ts" } (ADR 0090)',
  ]);
  assert.deepEqual(checkService({ dir, pkg, paths: ["src/main.ts"] }), [
    "package.json stackra.module ./src/notes.module.ts does not exist",
  ]);
});

// @covers sta-347:FR-005 sta-347:P-004
test("transition: a v3 service has stackra.config.ts, no main.ts, and its module file only when it says something", () => {
  const dir = "services/notes";
  const v3 = ["stackra.config.ts", "src/notes.module.ts", "runway.yaml"];
  assert.equal(isV2Service(v3), false);
  assert.deepEqual(checkService({ dir, pkg: {}, paths: v3 }), []);
  assert.deepEqual(checkService({ dir, pkg: {}, paths: ["stackra.config.ts", "runway.yaml"] }), []);
  assert.deepEqual(checkService({ dir, pkg: {}, paths: ["src/encore.service.ts"] }), [
    "stackra.config.ts missing (v3 service shape, ADR 0294 R12; a v2 service keeps src/main.ts until STA-344)",
    "src/encore.service.ts: services hold no Encore files; stackra gen generates them (ADR 0124)",
  ]);
});

test("checkTestPlacement: test files must sit directly in __tests__/", () => {
  assert.deepEqual(
    checkTestPlacement([
      "packages/a/b/src/__tests__/x.test.ts",
      "apps/web/src/app/__tests__/page.test.tsx",
      ".agents/hooks/__tests__/guard.test.mjs",
      "packages/a/b/src/__tests__/fixture.ts",
      ".old/console.old/src/app.test.ts",
    ]),
    [],
  );
  assert.deepEqual(checkTestPlacement(["packages/a/b/src/x.test.ts", "tools/scripts/y.test.mjs"]), [
    "packages/a/b/src/x.test.ts: test files go in a __tests__/ folder (ADR 0022)",
    "tools/scripts/y.test.mjs: test files go in a __tests__/ folder (ADR 0022)",
  ]);
  assert.deepEqual(checkTestPlacement(["src/__tests__/deep/x.test.ts"]), [
    "src/__tests__/deep/x.test.ts: test files go in a __tests__/ folder (ADR 0022)",
  ]);
  assert.deepEqual(checkTestPlacement(["src/__tests__/x.spec.ts"]), [
    "src/__tests__/x.spec.ts: name it <subject>.test.<ext>, not .spec (ADR 0022)",
  ]);
  assert.deepEqual(
    checkTestPlacement(["src/__tests__/x.int.test.ts", "src/__tests__/x.e2e.test.ts"]),
    [],
  );
  assert.deepEqual(checkTestPlacement(["packages/a/b/src/__tests__/x.e2e.page.tsx"]), []);
  assert.deepEqual(checkTestPlacement(["packages/a/b/src/x.e2e.page.tsx"]), [
    "packages/a/b/src/x.e2e.page.tsx: an e2e page goes in a __tests__/ folder (ADR 0022)",
  ]);
  assert.deepEqual(checkTestPlacement(["src/x/x.stories.tsx"]), [
    "src/x/x.stories.tsx: no Storybook; test the component in __tests__/",
  ]);
});

test("checkJsonConfigs: a JSONC-capable *.json config is a finding; MUST_STAY_JSON paths are not", () => {
  assert.deepEqual(
    checkJsonConfigs([
      "package.json",
      "apps/console/package.json",
      "apps/console/tsconfig.json",
      "packages/tooling/typescript/src/node.json",
      "apps/mobile/app.json",
      "apps/mobile/eas.json",
      "services/orders/openapi.json",
      "packages/commerce/payments/showcase/cart.json",
      "openapi.json",
      "assets/lang/ar.json",
      "packages/x/assets/lang/en-US/orders.json",
      "tools/lines/expected/report.json",
      "tools/lines/fixture/input.json",
      "apps/mobile/capabilities.json",
      "templates/mobile/capabilities.json",
      "templates/mobile/locales/ar.json",
      "workers/edge/edge.json",
      "tools/release/registry-actions.json",
      "apps/docs/src/docs.json",
      "docs/content/meta.json",
      "docs/content/guides/advanced/meta.json",
      "packages/developer/gen/schema/docs.json",
      ".claude/settings.json",
      ".changeset/config.json",
      "assets/landing/index.json",
      "services/billing/assets/seeds/plans/price-levels.json",
      "assets/seeds/credits.json",
      "services/orders/assets/ai/orders/explain-order.eval.json",
      "brand.json",
      "apps/mobile/brand.json",
      "apps/playground/src/constants/brand-themes/jute.json",
      "packages/design-system/showcase/api/react/free/button.json",
      "packages/connectors/here/src/node/drivers/__tests__/fixtures/here-matrix-dubai.json",
      "src/__tests__/fixtures/v2/order.json",
      ".agents/skills/x/scripts/package.json",
      "apps/console/turbo.jsonc",
      ".oxlintrc.jsonc",
      "README.md",
    ]),
    [],
  );
  const flagged = [
    "apps/console/turbo.json",
    ".oxfmtrc.json",
    "knip.json",
    ".agents/models.json",
    "packages/x/brand.json",
    "packages/x/fixtures/order.json",
    "docs/content/guides/nav.json",
    "services/orders/assets/ai/orders/notes.json",
  ];
  assert.deepEqual(
    checkJsonConfigs(flagged).map((m) => m.split(":")[0]),
    flagged,
  );
  const yamlOwed = [
    ".agents/models.jsonc",
    ".mcp.jsonc",
    "tools/x/config.jsonc",
    "tools/scripts/other-baseline.jsonc",
  ];
  assert.deepEqual(
    checkJsonConfigs([
      ...yamlOwed,
      "knip.jsonc",
      "opencode.jsonc",
      ".oxfmtrc.jsonc",
      "tools/scripts/squawk-baseline.jsonc",
    ]).map((m) => m.split(":")[0]),
    yamlOwed,
  );
});

test("checkRunwaySchemas: each shipped runway schema is a byte copy of its tools/schemas file", () => {
  const files: Record<string, string> = {};
  for (const kind of ["app", "root", "service"]) {
    files[`tools/schemas/runway-${kind}.schema.json`] = `{ "title": "${kind}" }\n`;
    files[`packages/developer/runway/schema/${kind}.json`] = `{ "title": "${kind}" }\n`;
  }
  assert.deepEqual(
    checkRunwaySchemas((p) => files[p]),
    [],
  );

  files["packages/developer/runway/schema/root.json"] = '{"title":"root"}\n';
  delete files["packages/developer/runway/schema/service.json"];
  assert.deepEqual(
    checkRunwaySchemas((p) => files[p]).map((m) => m.split(":")[0]),
    [
      "packages/developer/runway/schema/root.json differs from tools/schemas/runway-root.schema.json",
      "packages/developer/runway/schema/service.json differs from tools/schemas/runway-service.schema.json",
    ],
  );
  assert.match(
    checkRunwaySchemas((p) => files[p])[0] ?? "",
    /: make both the zod-derived text, editing tools\/schemas\/runway-root\.schema\.json and running `cp tools\/schemas\/runway-root\.schema\.json packages\/developer\/runway\/schema\/root\.json` \(ADR 0400 decision 7\)$/,
  );
});

test("runwayKindOf: root, app and Worker members, service members and the scaffold templates; nothing else", () => {
  assert.equal(runwayKindOf("runway.yaml"), "root");
  assert.equal(runwayKindOf("apps/docs/runway.yaml"), "app");
  assert.equal(runwayKindOf("workers/static/runway.yaml"), "app");
  assert.equal(runwayKindOf("tools/scaffold/templates/apps/console/runway.yaml"), "app");
  assert.equal(runwayKindOf("services/commerce/runway.yaml"), "service");
  assert.equal(runwayKindOf("tools/scaffold/templates/services/service/runway.yaml"), "service");
  for (const p of [
    "apps/docs/src/runway.yaml",
    "packages/developer/runway/runway.yaml",
    "services/runway.yaml",
    "runway.yml",
  ])
    assert.equal(runwayKindOf(p), undefined, p);
  // STA-2936: a service in a product folder and a deployed integration, only at a member's root.
  const members = ["services/academy/people", "packages/integrations/shopify"];
  assert.equal(runwayKindOf("services/academy/people/runway.yaml", members), "service");
  assert.equal(runwayKindOf("packages/integrations/shopify/runway.yaml", members), "app");
  assert.equal(runwayKindOf("services/academy/people/runway.yaml"), undefined);
  assert.equal(runwayKindOf("services/commerce/src/runway.yaml", ["services/commerce"]), undefined);
  assert.equal(
    runwayKindOf("packages/data/search/runway.yaml", ["packages/data/search"]),
    undefined,
  );
  assert.equal(isRunwayFile("services/commerce/runway.yaml"), true);
  assert.equal(isRunwayFile("apps/docs/runway.yml"), true);
  assert.equal(isRunwayFile(".agents/skills/x/runway.yaml"), false);
  assert.equal(isRunwayFile("runway.yaml.md"), false);
});

/** One schema issue the stub reports. */
type Issue = { readonly path: string; readonly message: string };

/** A stand-in for the built @stackra/runway entry: records its calls and refuses documents with `bad: true`. */
function stubRunway(
  placement: readonly { readonly code: string; readonly message: string }[] = [],
  requires: readonly Issue[] = [],
) {
  class RunwayInvalidError extends Error {
    readonly issues: readonly Issue[];

    constructor(source: string, issues: readonly Issue[]) {
      super(source);
      this.issues = issues;
    }
  }
  const calls: unknown[][] = [];
  const runway = {
    RunwayInvalidError,
    parseRunway(kind: string, document: unknown, source: string): unknown {
      calls.push(["parseRunway", kind, source]);
      const doc = document as { readonly bad?: boolean; readonly crash?: boolean } | null;
      if (doc?.bad)
        throw new RunwayInvalidError(source, [
          { path: "environments.dev.member", message: "Unrecognized key" },
          { path: "", message: "Invalid input" },
        ]);
      if (doc?.crash) throw new TypeError("boom");
      return document;
    },
    checkPlacement(root: unknown, services: readonly string[]) {
      calls.push(["checkPlacement", (root as { readonly project?: string }).project, services]);
      return placement;
    },
    checkRequires(root: unknown, service: unknown) {
      calls.push(["checkRequires", (root as { readonly project?: string }).project, service]);
      return requires;
    },
  };
  return { calls, runway };
}

test("checkRunwayFiles: each file is parsed for its kind; the root reaches checkPlacement, each service checkRequires", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\nenvironments: {}\n",
    "apps/docs/runway.yaml": "version: 3\nenvironments: {}\n",
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const { calls, runway } = stubRunway();
  const out = checkRunwayFiles({
    files: Object.keys(files),
    read: (p) => files[p] ?? "",
    runway,
    services: ["commerce"],
  });
  assert.deepEqual(out, []);
  assert.deepEqual(calls, [
    ["parseRunway", "root", "runway.yaml"],
    ["checkPlacement", "acme", ["commerce"]],
    ["parseRunway", "app", "apps/docs/runway.yaml"],
    ["parseRunway", "service", "services/commerce/runway.yaml"],
    ["checkRequires", "acme", { version: 3, environments: {} }],
  ]);
});

test("checkRunwayFiles: a product-folder service and a deployed integration are placed by the member folders (STA-2936)", () => {
  const files: Record<string, string> = {
    "services/academy/people/runway.yaml": "version: 3\nenvironments: {}\n",
    "packages/integrations/shopify/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const { calls, runway } = stubRunway();
  const out = checkRunwayFiles({
    files: Object.keys(files),
    read: (p) => files[p] ?? "",
    runway,
    services: ["people"],
    members: ["services/academy/people", "packages/integrations/shopify"],
  });
  assert.deepEqual(out, []);
  assert.deepEqual(calls.slice(0, 2), [
    ["parseRunway", "service", "services/academy/people/runway.yaml"],
    ["parseRunway", "app", "packages/integrations/shopify/runway.yaml"],
  ]);
  const { runway: unplaced } = stubRunway();
  assert.equal(
    checkRunwayFiles({
      files: Object.keys(files),
      read: (p) => files[p] ?? "",
      runway: unplaced,
      services: [],
    }).length,
    2,
  );
});

test("checkRunwayFiles: an unserved requirement names the service file and its requires path", () => {
  const files: Record<string, string> = {
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
    "runway.yaml": "version: 3\nproject: acme\n",
  };
  const { runway } = stubRunway(
    [],
    [{ path: "requires.cache", message: "No driver serves this valkey requirement" }],
  );
  assert.deepEqual(
    checkRunwayFiles({
      files: Object.keys(files),
      read: (p) => files[p] ?? "",
      runway,
      services: ["commerce"],
    }),
    ["services/commerce/runway.yaml: requires.cache: No driver serves this valkey requirement"],
  );
});

test("checkRunwayFiles: a memory action store names the service file; the manifest beside it reaches checkActionStores (STA-2798)", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\n",
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const manifest = { drivers: [{ key: "actions.IdempotencyStore" }] };
  const asked: unknown[] = [];
  const { runway } = stubRunway();
  const out = checkRunwayFiles({
    files: Object.keys(files),
    read: (p) => files[p] ?? "",
    readManifest: (p) => {
      asked.push(p);
      return p === "services/commerce/stackra.manifest.json" ? manifest : undefined;
    },
    runway: {
      ...runway,
      checkActionStores: (root, service, given) =>
        given === manifest && (root as { readonly project?: string }).project === "acme" && service
          ? [
              {
                path: "environments.production.config.actions.stores.idempotency",
                message: "production keeps it in memory",
              },
            ]
          : [],
    },
    services: ["commerce"],
  });
  assert.deepEqual(asked, ["services/commerce/stackra.manifest.json"]);
  assert.deepEqual(out, [
    "services/commerce/runway.yaml: environments.production.config.actions.stores.idempotency: production keeps it in memory",
  ]);
});

test("checkRunwayFiles: a service's own destination reaches checkServiceDestinations with its key and folder (ADR 0542)", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\n",
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const members: unknown[] = [];
  const { runway } = stubRunway();
  const out = checkRunwayFiles({
    files: Object.keys(files),
    read: (p) => files[p] ?? "",
    runway: {
      ...runway,
      checkServiceDestinations: (_root, _service, member) => {
        members.push(member);
        return [
          {
            path: "environments.staging.destinations.services",
            message: "No driver ships services to cloudfare-workers",
          },
        ];
      },
    },
    services: ["commerce"],
  });
  assert.deepEqual(members, [{ key: "commerce", path: "services/commerce" }]);
  assert.deepEqual(out, [
    "services/commerce/runway.yaml: environments.staging.destinations.services: No driver ships services to cloudfare-workers",
  ]);
});

test("checkRunwayFiles: a runway build without checkActionStores still checks the rest", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\n",
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const { runway } = stubRunway();
  assert.deepEqual(
    checkRunwayFiles({
      files: Object.keys(files),
      read: (p) => files[p] ?? "",
      readManifest: () => ({ drivers: [{ key: "actions.IdempotencyStore" }] }),
      runway,
      services: ["commerce"],
    }),
    [],
  );
});

test("checkRunwayFiles: schema issues name file and path; placement issues name the code", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\n",
    "services/commerce/runway.yaml": "bad: true\n",
  };
  const { runway } = stubRunway([
    {
      code: "member_unplaced",
      message: 'production: "billing" is in no group and the topology has no default group',
    },
  ]);
  assert.deepEqual(
    checkRunwayFiles({
      files: Object.keys(files),
      read: (p) => files[p] ?? "",
      runway,
      services: ["billing", "commerce"],
    }),
    [
      'runway.yaml: production: "billing" is in no group and the topology has no default group (member_unplaced)',
      "services/commerce/runway.yaml: environments.dev.member: Unrecognized key",
      "services/commerce/runway.yaml: (document): Invalid input",
    ],
  );
});

test("checkRunwayFiles: a config block that sets a runtime-only field names the file and its path (STA-2844)", () => {
  const files: Record<string, string> = {
    "runway.yaml": "version: 3\nproject: acme\n",
    "services/commerce/runway.yaml": "version: 3\nenvironments: {}\n",
  };
  const fields = [
    { config: "outbox.relay_inbox", field: "environment", variable: "STACKRA_ENVIRONMENT" },
  ];
  const seen: unknown[][] = [];
  const { runway } = stubRunway();
  const input = {
    files: Object.keys(files),
    read: (p: string) => files[p] ?? "",
    runway: {
      ...runway,
      checkRuntimeOnlyConfig(document: unknown, given: readonly unknown[]) {
        seen.push([document, given]);
        return (document as { readonly project?: string }).project === undefined
          ? [
              {
                path: "environments.dev.config.outbox.relay_inbox.environment",
                message: "is runtime-only",
              },
            ]
          : [];
      },
    },
    services: ["commerce"],
  };
  assert.deepEqual(checkRunwayFiles({ ...input, runtimeOnly: fields }), [
    "services/commerce/runway.yaml: environments.dev.config.outbox.relay_inbox.environment: is runtime-only",
  ]);
  assert.deepEqual(
    seen.map(([, given]) => given),
    [fields, fields],
  );
  // Without the repository's fields the check still runs, with none.
  seen.length = 0;
  checkRunwayFiles(input);
  assert.deepEqual(
    seen.map(([, given]) => given),
    [[], []],
  );
});

test("checkRunwayFiles: a misplaced file, invalid YAML and a repeated key are one finding each; other errors throw", () => {
  const files: Record<string, string> = {
    "packages/developer/runway/runway.yaml": "version: 3\n",
    "apps/docs/runway.yaml": "version: [\n",
    "services/commerce/runway.yaml": "version: 3\nversion: 3\n",
  };
  const { calls, runway } = stubRunway();
  const out = checkRunwayFiles({
    files: Object.keys(files),
    read: (p) => files[p] ?? "",
    runway,
    services: [],
  });
  assert.equal(out.length, 3);
  assert.match(
    out[0] ?? "",
    /^packages\/developer\/runway\/runway\.yaml: no runway kind applies here/,
  );
  assert.match(out[1] ?? "", /^apps\/docs\/runway\.yaml: not valid YAML/);
  assert.match(out[2] ?? "", /^services\/commerce\/runway\.yaml: not valid YAML/);
  assert.deepEqual(calls, []);
  assert.throws(
    () =>
      checkRunwayFiles({
        files: ["runway.yaml"],
        read: () => "crash: true\n",
        runway,
        services: [],
      }),
    TypeError,
  );
});

test("checkYamlFlowMaps: names file and line of a flow mapping; allows block maps, flow lists and {}", () => {
  const bad = "a: 1\nb:\n  c: { d: e }\n";
  assert.deepEqual(checkYamlFlowMaps("x.yml", bad), [
    "x.yml:3: flow mapping; write a block mapping (YAML standard, STA-299)",
  ]);
  assert.deepEqual(checkYamlFlowMaps("x.yml", "a: [b, c]\npermissions: {}\nd:\n  e: f\n"), []);
  assert.equal(
    (checkYamlFlowMaps("x.yml", "a: [")[0] ?? "").startsWith("x.yml: not valid YAML"),
    true,
  );
});

test("checkJsonConfigs: a service's assets/defaults JSON stays JSON (imported as a JSON module)", () => {
  assert.deepEqual(checkJsonConfigs(["services/notifications/assets/defaults/rule-sets.json"]), []);
  assert.equal(checkJsonConfigs(["services/notifications/config.json"]).length, 1);
});

test("checkJsonConfigs: the benchmark harness's framework, agent-script and settings JSON stay JSON (read with JSON.parse)", () => {
  assert.deepEqual(
    checkJsonConfigs([
      "benchmarks/baselines/nestjs/framework.json",
      "benchmarks/baselines/reference/framework.json",
      "benchmarks/baselines/nestjs/solutions/01-add-a-field/agent-script.json",
      "benchmarks/baselines/reference/solutions/05-business-rule-across-layers/agent-script.json",
      "benchmarks/tasks/02-authenticated-endpoint/settings.json",
    ]),
    [],
  );
  // The entry is those three names only: any other JSON in the harness is still a finding.
  assert.equal(checkJsonConfigs(["benchmarks/runner/limits.json"]).length, 1);
  assert.equal(
    checkJsonConfigs(["benchmarks/tasks/02-authenticated-endpoint/other.json"]).length,
    1,
  );
});

test("checkYamlFlowMaps: reads every document of a multi-document file (a Maestro flow)", () => {
  const flow = "appId: com.figentra.os\n---\n- launchApp\n- tapOn:\n    text: Sign in\n";
  assert.deepEqual(checkYamlFlowMaps("flow.yaml", flow), []);
  assert.deepEqual(checkYamlFlowMaps("flow.yaml", "appId: x\n---\n- tapOn: { text: Go }\n"), [
    "flow.yaml:3: flow mapping; write a block mapping (YAML standard, STA-299)",
  ]);
});

test("isRepoOwnedYaml: skips generated and vendored YAML", () => {
  for (const p of ["lefthook.yml", ".github/workflows/ci.yml", ".agents/routing.yaml"])
    assert.equal(isRepoOwnedYaml(p), true);
  for (const p of [
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    ".agents/skills/x/a.yml",
    ".agents/reference/a.yml",
    "a.json",
  ])
    assert.equal(isRepoOwnedYaml(p), false);
});

/** A double quote, kept out of the import-shaped strings below. */
const Q = '"';

test("checkImports: flags an extension in a TS import and a relative import climbing two folders", () => {
  // Built with Q so this file's own source holds no import the check would flag.
  const src = [
    `import { a } from ${Q}./a.js${Q};`,
    `export * from ${Q}../b.ts${Q};`,
    `const c = await import(${Q}#src/c.tsx${Q});`,
    `vi.mock(${Q}../../d${Q});`,
    `import ${Q}../../../e${Q};`,
  ].join("\n");
  assert.deepEqual(checkImports("x.ts", src), [
    'x.ts: import "./a.js" names a file extension; drop it (bundler resolution, ADR 0233)',
    'x.ts: import "../b.ts" names a file extension; drop it (bundler resolution, ADR 0233)',
    'x.ts: import "#src/c.tsx" names a file extension; drop it (bundler resolution, ADR 0233)',
    'x.ts: import "../../d" climbs two or more folders; use the member\'s # alias (ADR 0233)',
    'x.ts: import "../../../e" climbs two or more folders; use the member\'s # alias (ADR 0233)',
  ]);
});

test("checkImports: allows same-folder, one-up, # aliases, packages, JSON and asset queries", () => {
  const src = [
    'import { a } from "./a";',
    'import { b } from "../b";',
    'import { c } from "#src/deep/c";',
    'import { z } from "zod";',
    'import pkg from "../package.json" with { type: "json" };',
    'import logo from "./logo.svg?url";',
    'const u = new URL("../../assets/", import.meta.url);',
  ].join("\n");
  assert.deepEqual(checkImports("x.ts", src), []);
});

test("isMemberSource: member TS only; Node-loaded tooling presets and lint fixtures are exempt", () => {
  for (const p of [
    "apps/console/src/main.ts",
    "packages/x/y/src/a.tsx",
    "services/s/src/m.mts",
    "workers/w/src/main.ts",
    "templates/console/src/main.tsx",
    "packages/developer/coding-standard/src/core/constants/__tests__/stackra-plugin.constant.test.ts",
    "packages/developer/repo-checks/src/node/functions/check-member.function.ts",
    // The spec checks left with the spec gate (2026-12-04), so a `spec-*` file here is ordinary member source again.
    "packages/developer/repo-checks/src/node/functions/spec-check-stage.function.ts",
  ])
    assert.equal(isMemberSource(p), true);
  for (const p of [
    "packages/tooling/vitest/src/preset-react.ts",
    "packages/developer/coding-standard/src/core/constants/stackra-plugin.constant.ts",
    "packages/developer/coding-standard/src/core/functions/file-kind.function.ts",
    "packages/tooling/oxlint/src/__tests__/fixtures/packages/demo/pkg/src/index.ts",
    "tools/scripts/scaffold.mjs",
    ".opencode/plugins/guard/decide.ts",
    "apps/console/src/a.js",
  ])
    assert.equal(isMemberSource(p), false);
});

/** An Expo app config's text with the given `expo` block. */
const config = (expo: unknown): string => JSON.stringify({ expo });

// @covers STA-461
test("checkIosFormFactor: refuses an orientation lock and a full-screen request; allows none or default", () => {
  assert.deepEqual(checkIosFormFactor("a/app.json", config({ name: "x" })), []);
  assert.deepEqual(checkIosFormFactor("a/app.json", config({ orientation: "default" })), []);
  assert.deepEqual(checkIosFormFactor("a/app.json", JSON.stringify({ name: "not expo" })), []);
  const locked = checkIosFormFactor("a/app.json", config({ orientation: "portrait" }));
  assert.equal(locked.length, 1);
  assert.match(locked[0] ?? "", /orientation.*portrait.*STA-461/);
  const full = checkIosFormFactor("a/app.json", config({ ios: { requireFullScreen: true } }));
  assert.equal(full.length, 1);
  assert.match(full[0] ?? "", /requireFullScreen/);
});

test("checkWindowSizing: refuses Dimensions.get and allows the window hook", () => {
  assert.equal(checkWindowSizing("a.tsx", "const { width } = Dimensions.get('window');").length, 1);
  assert.deepEqual(checkWindowSizing("a.tsx", "const { width } = useWindowDimensions();"), []);
});

test("isExpoAppConfig: app members and app templates only", () => {
  assert.equal(isExpoAppConfig("apps/mobile/app.json"), true);
  assert.equal(isExpoAppConfig("tools/scaffold/templates/apps/mobile/app.json"), true);
  assert.equal(isExpoAppConfig("apps/mobile/src/app.json"), false);
  assert.equal(isExpoAppConfig("packages/x/y/app.json"), false);
});
