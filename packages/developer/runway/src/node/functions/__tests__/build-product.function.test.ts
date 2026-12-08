/**
 * Stackra file contract:
 * Purpose: the product build and deploy test set (`buildProduct`, `deployProduct`) on two products with no app members:
 *          the template PR's root runway and academy's (three surfaces, a portal preset, one mobile app with three
 *          packages), and on a product whose mobile app is an `app:mobile` member (packed, never written, STA-3665).
 *          A dry run plans the bundles, writes each app's config with only its capability flags and its packages
 *          built in, and records the EAS builds; a real build runs the bundler against the shell's import
 *          map and writes the bundle manifest; a flag the line does not offer is refused; the deploy publishes the
 *          built bundles and host rows, lists the landing seeds and submits the builds, and refuses a production deploy
 *          without its approval or an app without store accounts.
 * Boundary: test only; temporary folders, real git for the template checkouts, a fake bundler and fake EAS and wrangler.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0436; ADR 0439; ADR 0441 (decision 3); ADR 0481.
 */
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { buildProduct } from "#node/functions/build-product.function";
import { deployProduct } from "#node/functions/deploy-product.function";
import { dryRunCommand } from "#node/functions/dry-run-command.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { SurfaceBundler } from "#node/types/surface-bundler.type";

import {
  ACADEMY_PACKAGES,
  ACADEMY_RUNWAY,
  put,
  TEMPLATE_RUNWAY,
  writeLines,
  writeProduct,
} from "./fixtures/product-fixture";

const SHA = "a".repeat(40);
let work: string;
let os: string;
let product: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "stackra-product-"));
  os = join(work, "os");
  product = join(work, "product");
  writeLines(os);
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

const read = (file: string) => JSON.parse(readFileSync(join(product, file), "utf8"));

/** A fake bundler that writes one entry chunk and answers it. */
const bundler: SurfaceBundler = async (job) => {
  put(join(job.outDir, `${job.surface}.js`), "export default () => {};\n");
  return {
    entry: `${job.surface}.js`,
    modulepreload: [],
    css: [],
    imports: Object.keys(job.importMap.imports),
  };
};

/** The template runway with an `ops` line that contributes `contributes`. */
const withOps = (contributes: string) =>
  TEMPLATE_RUNWAY.replace("mobile:\n", `  ops:\n    contributes: "${contributes}"\nmobile:\n`);

describe("buildProduct", () => {
  it("dry-runs the template: plans the bundles, writes the app config and records the EAS build", async () => {
    writeProduct(product, TEMPLATE_RUNWAY, {
      "@figentra/acme-example": ["console", "landing", "native"],
    });
    const build = await buildProduct({
      repository: product,
      scope: "@example",
      os,
      sha: SHA,
      dryRun: true,
    });

    expect(build.surfaces["console"]).toEqual({
      shell: {
        line: "os/console@3",
        package: "@example/os-console",
        version: "3.0.0",
        importMap: ["react", "react/jsx-runtime", "@stackra/ui/react"],
      },
      packages: ["@figentra/acme-example"],
      hosts: ["console.acme"],
      content: [],
    });
    expect(build.surfaces["landing"]?.content).toEqual(["assets/landing/index.json"]);
    expect(
      readFileSync(join(product, ".stackra/surfaces/console/bundle-entry.ts"), "utf8"),
    ).toContain("../../../packages/application/p0/src/console.ts");
    expect(existsSync(join(product, "dist/bundles"))).toBe(false);

    expect(build.mobile["app"]).toMatchObject({
      template: { line: "os/mobile@3", package: "@example/os-mobile", version: "3.0.0" },
      capabilities: ["push"],
      packages: { "@figentra/acme-example": "0.2.0" },
      buildIds: [],
    });
    const app = read(".stackra/mobile/app/app.json").expo;
    expect(app.extra.capabilities).toEqual(["push"]);
    expect(app.plugins).toEqual(["expo-notifications"]);
    expect(read(".stackra/mobile/app/package.json").dependencies).toEqual({
      "@figentra/acme-example": "0.2.0",
    });
    expect(
      readFileSync(join(product, ".stackra/mobile/app/src/products/product-modules.ts"), "utf8"),
    ).toContain('from "@figentra/acme-example/native"');
    expect(build.planned.map((step) => step.args[0])).toEqual(["build"]);
    expect(read("dist/product/build.json")).toEqual(structuredClone(build));
  });

  it("builds the template's bundles with the bundler and its app on EAS", async () => {
    writeProduct(product, TEMPLATE_RUNWAY, {
      "@figentra/acme-example": ["console", "landing", "native"],
    });
    const eas = dryRunCommand({
      answer: (command, args, cwd) =>
        command === "eas"
          ? JSON.stringify([{ id: "build-ios" }, { id: "build-android" }])
          : command === "pnpm"
            ? undefined // the checkout install is recorded, never run
            : runProgram(command, args, { cwd }),
    });
    const build = await buildProduct({
      repository: product,
      scope: "@example",
      os,
      sha: SHA,
      bundle: bundler,
      run: eas,
    });
    expect(build.surfaces["console"]?.bundle).toEqual({
      package: "acme",
      surface: "console",
      targets: "console@3",
      version: SHA.slice(0, 12),
      entry: "console.js",
      modulepreload: [],
      css: [],
      imports: ["react", "react/jsx-runtime", "@stackra/ui/react"],
    });
    expect(read(`dist/bundles/console/${SHA.slice(0, 12)}/bundle.manifest.json`).targets).toBe(
      "console@3",
    );
    expect(build.surfaces["landing"]?.bundle?.targets).toBe("landing@1");
    expect(build.mobile["app"]?.buildIds).toEqual(["build-ios", "build-android"]);
  });

  it("writes the ops contributions as a declarative bundle and refuses a package that is missing", async () => {
    const packages = { "@figentra/acme-example": ["console", "landing", "native"] } as const;
    writeProduct(product, withOps("@figentra/acme-example"), packages);
    const build = await buildProduct({
      repository: product,
      scope: "@example",
      os,
      sha: SHA,
      bundle: bundler,
      surfacesOnly: true,
    });
    const folder = `dist/bundles/ops/${SHA.slice(0, 12)}`;
    expect(build.ops).toMatchObject({ package: "acme", targets: "ops@1" });
    expect(read(`${folder}/bundle.manifest.json`).entry).toBe("ops.contributions.json");
    expect(read(`${folder}/ops.contributions.json`)).toEqual({
      product: "acme",
      contributes: { package: "@figentra/acme-example" },
    });

    writeProduct(product, withOps("@figentra/missing"), packages);
    await expect(
      buildProduct({
        repository: product,
        scope: "@example",
        os,
        sha: SHA,
        bundle: bundler,
        surfacesOnly: true,
      }),
    ).rejects.toThrow(RunwayInvalidError);
  });

  it("keeps the last ops bundle on a dry run and on a refused build", async () => {
    writeProduct(product, withOps("@figentra/acme-example"), {
      "@figentra/acme-example": ["console", "landing", "native"],
    });
    const request = { repository: product, scope: "@example", os, surfacesOnly: true };
    await buildProduct({ ...request, sha: SHA, bundle: bundler });
    const dry = await buildProduct({ ...request, sha: "b".repeat(40), dryRun: true });
    expect(dry.ops).toBeUndefined();
    // No bundler: the surfaces are refused, so nothing is bundled.
    await expect(buildProduct({ ...request, sha: "c".repeat(40) })).rejects.toThrow(
      RunwayInvalidError,
    );
    expect(readdirSync(join(product, "dist/bundles/ops"))).toEqual([SHA.slice(0, 12)]);
  });

  it("dry-runs an app:mobile member: packs it into the checkout, writes its config, records the EAS build", async () => {
    const runway = `version: 3
project: acme-platform
product:
  key: acme
mobile:
  field:
    member: apps/field
    identity:
      name: { en: Acme Field, ar: أكمي الميداني }
      ios: { bundleId: com.acme.field, team: ABCDE12345 }
      android: { package: com.acme.field }
    eas: { channel: production, appleTeamType: COMPANY_OR_ORGANIZATION }
environments:
  production:
    regions: [me-central-1]
    domains: { zone: acme.example }
    deploy: { on: promote, approval: github-environment }
`;
    writeProduct(product, runway, {});
    const member = join(product, "apps", "field");
    put(join(member, "package.json"), { name: "@acme/field", version: "0.3.0" });
    put(join(member, "app.json"), { expo: { name: "Field", slug: "field", plugins: [] } });
    const commands: string[] = [];
    // pnpm pack leaves a tarball and tar "unpacks" the member; git answers the commit. EAS never runs (dry run).
    const run: CommandRunner = async (command, args) => {
      commands.push(`${command} ${args[0] ?? ""}`);
      if (command === "pnpm" && args[0] === "pack") {
        writeFileSync(join(String(args[2]), "acme-field-0.3.0.tgz"), "");
        return "";
      }
      if (command === "tar") cpSync(member, String(args[3]), { recursive: true });
      return command === "git" ? `${SHA}\n` : "";
    };
    const build = await buildProduct({
      repository: product,
      scope: "@acme",
      sha: SHA,
      dryRun: true,
      run,
    });

    expect(build.mobile["field"]).toMatchObject({
      template: { line: "apps/field", package: "@acme/field", version: "0.3.0" },
      member: "apps/field",
      dir: ".stackra/mobile/field",
      packages: {},
      buildIds: [],
    });
    const app = read(".stackra/mobile/field/app.json").expo;
    expect(app.ios.bundleIdentifier).toBe("com.acme.field");
    expect(app.name).toBe("Acme Field");
    expect(build.planned.map((step) => [step.command, step.args[0]])).toEqual([["eas", "build"]]);
    expect(commands).toContain("pnpm pack");
    expect(commands.some((command) => command.startsWith("eas"))).toBe(false);
    expect(read("apps/field/app.json").expo.name).toBe("Field");
  });

  it("builds the surfaces only for dev and preview, and lists the mobile apps as skipped", async () => {
    writeProduct(product, TEMPLATE_RUNWAY, {
      "@figentra/acme-example": ["console", "landing", "native"],
    });
    const build = await buildProduct({
      repository: product,
      scope: "@example",
      os,
      sha: SHA,
      bundle: bundler,
      surfacesOnly: true,
    });
    expect(build.surfaces["console"]?.bundle?.entry).toBe("console.js");
    expect(build.mobile).toEqual({});
    expect(build.skipped).toEqual({ mobile: ["app"] });
    expect(existsSync(join(product, ".stackra/mobile"))).toBe(false);
  });

  it("builds a Stackra line's console from the installed line and gen's entry, with no packages", async () => {
    // A created app (ADR 0515): one surface on stackra/console@0, the line installed, gen's bundle entry written.
    put(
      join(product, "runway.yaml"),
      "version: 3\nproject: acme\nproduct:\n  key: acme\nsurfaces:\n  console:\n    shell: stackra/console@0\n    delivery: static\n  landing:\n    shell: os/landing@1\n    content: assets/landing\nenvironments: {}\n",
    );
    const line = join(product, "node_modules/@stackra/stackra-console");
    put(join(line, "package.json"), { name: "@stackra/stackra-console", version: "0.34.0" });
    put(join(line, "dist/import-map.json"), { imports: { react: "assets/react.js" } });
    const entry = "// gen's entry\nexport default async function register(): Promise<void> {}\n";
    put(join(product, ".stackra/surfaces/console/bundle-entry.ts"), entry);
    const build = await buildProduct({
      repository: product,
      scope: "@acme",
      sha: SHA,
      bundle: bundler,
      surfacesOnly: true,
      surfaces: ["console"],
    });
    expect(build.surfaces["console"]?.shell).toMatchObject({
      package: "@stackra/stackra-console",
      version: "0.34.0",
      importMap: ["react"],
    });
    expect(build.surfaces["console"]?.bundle?.entry).toBe("console.js");
    // Only the named surface is built, and gen's entry is never overwritten.
    expect(Object.keys(build.surfaces)).toEqual(["console"]);
    expect(readFileSync(join(product, ".stackra/surfaces/console/bundle-entry.ts"), "utf8")).toBe(
      entry,
    );
  });

  it("refuses a Stackra line's surface before gen has written its entry", async () => {
    put(
      join(product, "runway.yaml"),
      "version: 3\nproject: acme\nsurfaces:\n  console:\n    shell: stackra/console@0\nenvironments: {}\n",
    );
    const line = join(product, "node_modules/@stackra/stackra-console");
    put(join(line, "package.json"), { name: "@stackra/stackra-console", version: "0.34.0" });
    put(join(line, "dist/import-map.json"), { imports: {} });
    await expect(
      buildProduct({
        repository: product,
        scope: "@acme",
        sha: SHA,
        bundle: bundler,
        surfacesOnly: true,
      }),
    ).rejects.toThrow(/run stackra gen at the app root first/);
  });

  it("refuses academy's wallet flag, which the line does not offer", async () => {
    writeProduct(
      product,
      ACADEMY_RUNWAY("push, camera, scanner, wallet, kiosk, tap-to-pay, bluetooth"),
      ACADEMY_PACKAGES,
    );
    await expect(
      buildProduct({ repository: product, scope: "@example", os, sha: SHA, dryRun: true }),
    ).rejects.toThrow(/offers no capability wallet/);
  });

  it("dry-runs academy: three surfaces, the portal preset, one app with three packages", async () => {
    writeProduct(
      product,
      ACADEMY_RUNWAY("push, camera, scanner, kiosk, tap-to-pay, bluetooth"),
      ACADEMY_PACKAGES,
    );
    const build = await buildProduct({
      repository: product,
      scope: "@example",
      os,
      sha: SHA,
      dryRun: true,
    });
    expect(Object.keys(build.surfaces)).toEqual(["console", "portal", "landing"]);
    expect(build.surfaces["portal"]).toMatchObject({
      shell: { line: "os/console@3", package: "@example/os-console" },
      preset: "portal",
      packages: ["@figentra/academy-family-ui"],
      hosts: ["family.v2.academy"],
    });
    expect(build.surfaces["console"]?.packages).toHaveLength(2);
    expect(Object.keys(build.mobile["academy"]?.packages ?? {})).toHaveLength(3);
    const app = read(".stackra/mobile/academy/app.json").expo;
    expect(app.extra.capabilities).toEqual([
      "push",
      "camera",
      "scanner",
      "kiosk",
      "tap-to-pay",
      "bluetooth",
    ]);
    // the advertising id is blocked unless a capability opts in (STA-1577)
    expect(app.android.blockedPermissions).toEqual([
      "android.permission.ACCESS_FINE_LOCATION",
      "com.google.android.gms.permission.AD_ID",
    ]);
    expect(read(".stackra/mobile/academy/package.json").expo.autolinking.exclude).toEqual([
      "expo-location",
    ]);
  });

  it("refuses a package without the surface's export", async () => {
    writeProduct(product, TEMPLATE_RUNWAY, { "@figentra/acme-example": ["console", "native"] });
    await expect(
      buildProduct({ repository: product, scope: "@example", os, sha: SHA, dryRun: true }),
    ).rejects.toThrow(RunwayInvalidError);
  });
});

/** Builds the template with fake EAS ids and the fake bundler. */
async function built(): Promise<void> {
  writeProduct(product, TEMPLATE_RUNWAY, {
    "@figentra/acme-example": ["console", "landing", "native"],
  });
  const eas = dryRunCommand({
    answer: (command, args, cwd) =>
      command === "eas"
        ? JSON.stringify([{ id: "build-ios" }])
        : command === "pnpm"
          ? undefined // the checkout install is recorded, never run
          : runProgram(command, args, { cwd }),
  });
  await buildProduct({
    repository: product,
    scope: "@example",
    os,
    sha: SHA,
    bundle: bundler,
    run: eas,
  });
}

describe("deployProduct", () => {
  const STORES = {
    app: [
      { store: "app_store" as const, owner: "platform" as const, account: "figentra" },
      { store: "google_play" as const, owner: "platform" as const, account: "figentra" },
    ],
  };

  it("dry-runs a production deploy: bundles, host rows, release pointers, seeds and the submission", async () => {
    await built();
    const deploy = await deployProduct({
      repository: product,
      environment: "production",
      assets: { bucket: "assets", origin: "https://assets.example.test" },
      served: ["console@3", "landing@1"],
      firstRelease: true,
      stores: STORES,
      dryRun: true,
    });
    expect(deploy.surfaces.written).toEqual([
      "host:console.acme.figentra.com",
      "host:acme.figentra.com",
      "release:acme:console",
      "release:acme:landing",
    ]);
    expect(deploy.seeds).toEqual({ landing: ["assets/landing/index.json"] });
    expect(deploy.submitted).toEqual({ app: ["build-ios"] });
    expect(deploy.planned.map((step) => `${step.command} ${step.args[0]}`)).toEqual(
      expect.arrayContaining(["wrangler r2", "eas build:view", "eas submit"]),
    );
    expect(read("dist/product/deploy-production.json").sha).toBe(SHA);
  });

  it("publishes the surfaces only, with no store check and no submission", async () => {
    await built();
    const deploy = await deployProduct({
      repository: product,
      environment: "production",
      assets: { bucket: "assets", origin: "https://assets.example.test" },
      served: ["console@3", "landing@1"],
      firstRelease: true,
      surfacesOnly: true,
      dryRun: true,
    });
    expect(deploy.surfaces.written).toContain("release:acme:console");
    expect(deploy.submitted).toEqual({});
    expect(deploy.planned.some((step) => step.command === "eas")).toBe(false);
  });

  it("refuses production without its approval, an app without store accounts, and a deploy before a build", async () => {
    const request = {
      repository: product,
      environment: "production" as const,
      assets: { bucket: "assets", origin: "https://assets.example.test" },
      served: ["console@3", "landing@1"],
      firstRelease: true,
    };
    writeProduct(product, TEMPLATE_RUNWAY, {});
    await expect(deployProduct({ ...request, dryRun: true })).rejects.toThrow(
      /stackra build --product/,
    );
    await built();
    await expect(deployProduct({ ...request, stores: STORES })).rejects.toThrow(
      RunwayUnresolvedError,
    );
    await expect(deployProduct({ ...request, approved: true, dryRun: true })).rejects.toThrow(
      /No account publishes/,
    );
  });
});
