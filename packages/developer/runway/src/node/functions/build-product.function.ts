/**
 * Stackra file contract:
 * Purpose: `buildProduct(request)`, the build of a product that has no app members (`stackra build --product`):
 *          - per web surface: checks its shell line out, generates a bundle entry that loads every product package's
 *            `./<surface>` entry, has the bundler build it against the shell's import map into the folder the publish
 *            step reads, and writes the bundle manifest;
 *          - per mobile app: runs the mobile job (the template line checked out, the app's config and capability flags
 *            written, the product packages built in), with the EAS build;
 *          - writes the build manifest (`dist/product/build.json`).
 *          A production build of web surfaces first refuses the Stackra placeholders in the required web slots
 *          (`brandReleaseIssues`, the app asset kit's gate); each mobile app's job checks its own.
 *          `surfacesOnly` builds the web surfaces and lists the mobile apps as skipped (dev and preview); `surfaces`
 *          builds only the ones named. A surface on a Stackra line (`stackra/console@0`) is checked out from the app's
 *          installed `@stackra/stackra-<name>` (else the registry at `stackraVersion`) and bundles the entry gen wrote
 *          from the services' resources (`emitSurfaceBundle`), even with no packages; Runway never overwrites it.
 *          A dry run plans the bundles and records the EAS builds and the mobile checkout's install instead of
 *          running them; the checkouts, the generated config and the manifest are still written, so the outputs can
 *          be checked.
 * Boundary: writes under the product root only (`.stackra/`, `dist/`); builds through the given bundler, so Runway
 *           carries no build tool. Store accounts are checked when the app is submitted (`deployProduct`), not here.
 *           `ops` has no shell of a product's: its `contributes` is written as a declarative bundle (the
 *           contributions file and its manifest), with no bundler, and only when the surface bundles would be.
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 2 and 4); ADR 0439 (decisions 2 and 3); ADR 0441 (decision 3); ADR 0481;
 *                     ADR 0515 (decisions 3 and 4) and the 0436, 0441, 0481 amendments of 2026-12-04.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { brandSourcesFingerprint } from "@stackra/brand-kit";

import { STACKRA_LINE_OWNER } from "#core/constants/stackra-line-owner.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import { EDGE_PUBLISH_SETTINGS } from "#node/constants/edge-publish-settings.constant";
import { LINE_CHECKOUT_SETTINGS } from "#node/constants/line-checkout-settings.constant";
import { MOBILE_DEV_SETTINGS } from "#node/constants/mobile-dev-settings.constant";
import { PRODUCT_BUILD_SETTINGS } from "#node/constants/product-build-settings.constant";
import { checkoutLine } from "#node/functions/checkout-line.function";
import { dryRunCommand } from "#node/functions/dry-run-command.function";
import { readRunway } from "#node/functions/read-runway.function";
import { runProgram } from "#node/functions/run-program.function";
import { brandReleaseIssues } from "#node/functions/brand-release-issues.function";
import { runMobileJob } from "#node/functions/run-mobile-job.function";
import { exportSourceOf } from "#node/functions/export-source-of.function";
import { workspacePackages } from "#node/functions/workspace-packages.function";
import type { BundleManifest } from "#node/types/bundle-manifest.type";
import type { LineSource } from "#node/types/line-source.type";
import type { ProductBuild } from "#node/types/product-build.type";
import type { ProductBuildRequest } from "#node/types/product-build-request.type";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** The parts of `<owner>/<name>@<major>`. */
function partsOf(line: string): { owner: string; name: string; major: string } {
  const [owner = "", rest = ""] = line.split("/");
  const [name = "", major = ""] = rest.split("@");
  return { owner, name, major };
}

/**
 * Builds the product.
 *
 * @throws RunwayInvalidError naming every package that is missing or lacks the surface's export, and every bundle that
 *         cannot be built without a bundler.
 * @example
 * const build = await buildProduct({ repository: ".", scope: "@figentra", bundle: viteBundler });
 * build.surfaces.console?.bundle?.entry; // "console.1a2b3c.js"
 */
export async function buildProduct(request: ProductBuildRequest): Promise<ProductBuild> {
  const repository = resolve(request.repository);
  const root = readRunway(join(repository, "runway.yaml"), "root");
  const real = request.run ?? runProgram;
  const sha = request.sha ?? (await real("git", ["rev-parse", "HEAD"], { cwd: repository })).trim();
  // A dry run records the EAS builds and the mobile checkout's install; checkouts and the generated config are local
  // and really written.
  const run =
    request.dryRun === true
      ? dryRunCommand({
          head: sha,
          answer: (command, args, cwd) =>
            command === "eas" || (command === "pnpm" && args[0] === "install")
              ? undefined
              : real(command, args, { cwd }),
        })
      : real;
  const version = sha.slice(0, 12);
  const workspace = workspacePackages(repository);
  const source = (line: string): LineSource & { readonly version?: string } => {
    const { owner, name } = partsOf(line);
    if (owner === STACKRA_LINE_OWNER.owner) {
      // The line the app installs is the one its core release ships (lockstep); else the registry at that version.
      const installed = join(
        repository,
        "node_modules",
        STACKRA_LINE_OWNER.scope,
        `${owner}-${name}`,
      );
      return {
        scope: STACKRA_LINE_OWNER.scope,
        cwd: repository,
        ...(existsSync(join(installed, "package.json"))
          ? { local: installed }
          : request.stackraVersion === undefined
            ? {}
            : { version: request.stackraVersion }),
      };
    }
    return {
      scope: request.scope,
      cwd: repository,
      ...(request.os !== undefined && owner === "os"
        ? { local: resolve(request.os, "apps", name) }
        : {}),
    };
  };

  const issues: RunwayIssue[] = [];
  // A production build of web surfaces refuses the Stackra placeholders in the required web slots, decided from the
  // sources in assets/brand/ (ADR 0441 as amended, decision D6); mobile apps are checked by their own job.
  const webSurfaces = Object.entries(root.surfaces ?? {}).filter(
    ([surface, entry]) =>
      surface !== "ops" &&
      entry !== undefined &&
      "shell" in entry &&
      (request.surfaces === undefined || request.surfaces.includes(surface)),
  );
  if (
    (request.environment ?? RunwayEnvironment.Production) === RunwayEnvironment.Production &&
    webSurfaces.length > 0
  ) {
    const brand = await brandReleaseIssues(repository, ["web"]);
    // Refused before any bundle is built, so a refused release leaves nothing behind.
    if (brand.length > 0) throw new RunwayInvalidError("assets/brand/brand.yaml", brand);
  }
  const surfaces: Mutable<ProductBuild["surfaces"]> = {};
  for (const [surface, entry] of Object.entries(root.surfaces ?? {})) {
    if (surface === "ops" || entry === undefined || !("shell" in entry)) continue;
    if (request.surfaces !== undefined && !request.surfaces.includes(surface)) continue;
    const at = `surfaces.${surface}`;
    // A Stackra line's entry is gen's (`.stackra/surfaces/<surface>/bundle-entry.ts`), written from the services.
    const stackraLine = partsOf(entry.shell).owner === STACKRA_LINE_OWNER.owner;
    const genEntry = join(repository, PRODUCT_BUILD_SETTINGS.entryFile(surface));
    if (stackraLine && !existsSync(genEntry))
      issues.push({
        path: at,
        message: `No ${PRODUCT_BUILD_SETTINGS.entryFile(surface)}: run stackra gen at the app root first`,
      });
    const entries = (entry.packages ?? []).flatMap((name, index) => {
      const pkg = workspace.get(name);
      const file = pkg === undefined ? undefined : exportSourceOf(pkg, `./${surface}`);
      if (file === undefined)
        issues.push({
          path: `${at}.packages.${index}`,
          message:
            pkg === undefined
              ? `${name} is not a package under packages/`
              : `${name} has no ./${surface} export`,
        });
      return file === undefined ? [] : [{ name, file }];
    });
    const bundled = entries.length > 0 || stackraLine;
    if (bundled && request.dryRun !== true && request.bundle === undefined)
      issues.push({ path: at, message: "A surface with packages needs a bundler to build it" });

    const dir = join(repository, PRODUCT_BUILD_SETTINGS.lineDir(surface));
    rmSync(dir, { recursive: true, force: true });
    const shell = await checkoutLine({ ...source(entry.shell), line: entry.shell, into: dir, run });
    const mapFile = join(dir, LINE_CHECKOUT_SETTINGS.shellDist, "import-map.json");
    const importMap = existsSync(mapFile)
      ? (JSON.parse(readFileSync(mapFile, "utf8")) as { imports: Record<string, string> })
      : { imports: {} };
    if (!existsSync(mapFile))
      issues.push({
        path: at,
        message: `${shell.package}@${shell.version} has no built ${LINE_CHECKOUT_SETTINGS.shellDist}/import-map.json`,
      });

    const contentDir = entry.content === undefined ? undefined : join(repository, entry.content);
    const content =
      contentDir !== undefined && existsSync(contentDir)
        ? readdirSync(contentDir)
            .filter((file) => file.endsWith(".json"))
            .map((file) => `${entry.content}/${file}`)
        : [];

    let bundle: BundleManifest | undefined;
    if (bundled) {
      const entryFile = join(repository, PRODUCT_BUILD_SETTINGS.entryFile(surface));
      mkdirSync(dirname(entryFile), { recursive: true });
      if (!stackraLine)
        writeFileSync(
          entryFile,
          [
            "// Written by Runway's product build from the root runway's packages; never committed.",
            ...entries.map(
              ({ file }, index) =>
                `import * as p${index} from ${JSON.stringify(relative(dirname(entryFile), file).replace(/^(?!\.)/, "./"))};`,
            ),
            "",
            "type Register = (shell: unknown) => unknown;",
            `const modules: readonly { readonly register?: unknown; readonly default?: unknown }[] = [${entries.map((_, index) => `p${index}`).join(", ")}];`,
            "",
            "/** Registers every product package's entry into the shell, in runway order. */",
            "export default async function register(shell: unknown): Promise<void> {",
            "  for (const module of modules) {",
            "    const entry = module.register ?? module.default;",
            '    if (typeof entry === "function") await (entry as Register)(shell);',
            "  }",
            "}",
            "",
          ].join("\n"),
        );
      const outDir = join(repository, EDGE_PUBLISH_SETTINGS.bundleDir, surface, version);
      if (request.dryRun !== true && request.bundle !== undefined && issues.length === 0) {
        rmSync(join(repository, EDGE_PUBLISH_SETTINGS.bundleDir, surface), {
          recursive: true,
          force: true,
        });
        const files = await request.bundle({
          root: repository,
          surface,
          entry: entryFile,
          importMap,
          outDir,
        });
        bundle = {
          package: root.product?.key ?? root.project,
          surface,
          targets: `${shell.name}@${shell.major}`,
          version,
          ...files,
        };
        writeFileSync(
          join(outDir, EDGE_PUBLISH_SETTINGS.manifestFile),
          `${JSON.stringify(bundle, null, 2)}\n`,
        );
      }
    }

    surfaces[surface] = {
      shell: {
        line: entry.shell,
        package: shell.package,
        version: shell.version,
        importMap: Object.keys(importMap.imports),
      },
      ...(entry.preset === undefined ? {} : { preset: entry.preset }),
      packages: entries.map(({ name }) => name),
      hosts: [
        ...(entry.host === undefined ? [] : [entry.host]),
        ...(entry.hosts ?? []).map((item) => item.host),
      ],
      ...(bundle === undefined ? {} : { bundle }),
      content,
    };
  }
  const contributes = root.surfaces?.ops?.contributes;
  let ops: BundleManifest | undefined;
  if (contributes !== undefined) {
    const normalized = typeof contributes === "string" ? { package: contributes } : contributes;
    if (!workspace.has(normalized.package))
      issues.push({
        path: "surfaces.ops.contributes",
        message: `${normalized.package} is not a package under packages/`,
      });
    // The surface bundles' guard: a dry or refused build keeps the last ops bundle.
    else if (request.dryRun !== true && issues.length === 0) {
      const outDir = join(repository, EDGE_PUBLISH_SETTINGS.bundleDir, "ops", version);
      rmSync(join(repository, EDGE_PUBLISH_SETTINGS.bundleDir, "ops"), {
        recursive: true,
        force: true,
      });
      mkdirSync(outDir, { recursive: true });
      writeFileSync(
        join(outDir, EDGE_PUBLISH_SETTINGS.opsContributionsFile),
        `${JSON.stringify({ product: root.product?.key ?? root.project, contributes: normalized }, null, 2)}\n`,
      );
      ops = {
        package: root.product?.key ?? root.project,
        surface: "ops",
        targets: EDGE_PUBLISH_SETTINGS.opsTargets,
        version,
        entry: EDGE_PUBLISH_SETTINGS.opsContributionsFile,
        modulepreload: [],
        css: [],
        imports: [],
      };
      writeFileSync(
        join(outDir, EDGE_PUBLISH_SETTINGS.manifestFile),
        `${JSON.stringify(ops, null, 2)}\n`,
      );
    }
  }
  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);

  const mobile: Mutable<ProductBuild["mobile"]> = {};
  const skipped = request.surfacesOnly === true ? Object.keys(root.mobile ?? {}) : [];
  for (const [app, entry] of Object.entries(
    request.surfacesOnly === true ? {} : (root.mobile ?? {}),
  )) {
    const packages: Record<string, string> = {};
    for (const [index, name] of (entry.packages ?? []).entries()) {
      const pkg = workspace.get(name);
      if (pkg === undefined || exportSourceOf(pkg, MOBILE_DEV_SETTINGS.nativeExport) === undefined)
        issues.push({
          path: `mobile.${app}.packages.${index}`,
          message:
            pkg === undefined
              ? `${name} is not a package under packages/`
              : `${name} has no ./native export`,
        });
      else packages[name] = pkg.version;
    }
    if (issues.length > 0) continue;
    const templateDir = join(repository, PRODUCT_BUILD_SETTINGS.mobileDir(app));
    rmSync(templateDir, { recursive: true, force: true });
    const result = await runMobileJob({
      repository,
      app,
      templateDir,
      line: source(entry.template),
      environment: request.environment ?? RunwayEnvironment.Production,
      stores: [],
      buildOnly: true,
      packages,
      run,
    });
    mobile[app] = {
      template: {
        line: entry.template,
        package: result.template?.package ?? "",
        version: result.template?.version ?? "",
      },
      dir: relative(repository, templateDir),
      capabilities: [...(entry.capabilities ?? [])],
      packages,
      buildIds: result.record.reference.split(",").filter((id) => id !== "" && id !== "undefined"),
    };
  }
  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);

  const planned: DeployStep[] =
    "calls" in run ? (run.calls as DeployStep[]).filter((call) => call.command === "eas") : [];
  const build: ProductBuild = {
    product: root.product?.key ?? root.project,
    sha,
    // Which brand sources this build was made from, so a store submission can refuse one made from other sources.
    brand: await brandSourcesFingerprint(repository),
    version,
    dryRun: request.dryRun === true,
    surfaces,
    ...(ops === undefined ? {} : { ops }),
    mobile,
    skipped: { mobile: skipped },
    planned,
  };
  const manifest = join(repository, PRODUCT_BUILD_SETTINGS.manifest);
  mkdirSync(dirname(manifest), { recursive: true });
  writeFileSync(manifest, `${JSON.stringify(build, null, 2)}\n`);
  return build;
}
