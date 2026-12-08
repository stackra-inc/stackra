/**
 * Stackra file contract:
 * Purpose: `runMobileJob(request)`, the mobile job: started by a merge (no variant) or by an OS event for a scope (a
 *          white-label variant), it reads the app from the root runway's `mobile`, checks the white-label mode and the
 *          store accounts, enforces ADR 0545 on a white-label build (`whiteLabelAccountProblems`: never under the
 *          platform's Apple account, nor under its Google Play account while the product's `playMemberBinaries` is
 *          off; under a scope's own account only when its Connection is in the vault, its Apple team is not the
 *          platform's, the listing names the member as seller and copyright holder and the distinctness answers are
 *          recorded), refuses a white-label build under a scope's own store account (fail closed) until the
 *          Requirements Center gate (`requirements`) reports no required item open for that store, refuses a build
 *          whose linked native modules lack an iOS purpose string (in the base config or a locale file it names,
 *          `checkPurposeStrings`, STA-3692), writes the template checkout's Expo config with the capability flags
 *          applied
 *          (unused plugins, native modules, permission strings and entitlements left out, the Firebase config files
 *          copied in), writes its `eas.json` profiles with the product's exact toolchain pins (the build profile and
 *          channel are the environment's `mobile.channel`, else the app's `eas.channel`), installs the
 *          checkout's dependencies when it has none (EAS loads the config plugins from them), and starts the build
 *          through the `eas` provider on the app's EAS channel; a merge-started build first checks the non-interactive
 *          EAS sequence (`easPreflight`) and runs eas with the app's Apple team variables (`appleTeamEnvOf`, STA-3701).
 *          With `line`, it first checks the app's template line
 *          out into `templateDir` (`checkoutLine`, a git checkout of the release) and commits the written config there,
 *          so EAS builds exactly that commit. An app built from an `app:mobile` member (`member: apps/<name>`) is
 *          packed from the repository into `templateDir` instead (`checkoutMember`), with no `line` and no `sha`, its
 *          `capabilities.json` optional, and goes on as a template checkout does.
 * Boundary: reads the root runway, `mise.toml`, the app's Firebase config files and the template's
 *           `app.json`, `capabilities.json`, `eas.json` and `package.json`; writes only `app.json`, `eas.json`, the
 *           Firebase config files, `package.json`, a copy of the product's `.npmrc`, the install and, with
 *           `packages`, the product module in the template checkout (and, with `line`, the checkout itself); runs
 *           `npm`, `tar`, `pnpm`, `git` and `eas` through the
 *           command runner, so `dryRunCommand` makes the whole job a dry run that still writes the generated config.
 *           Calls the store-connection port (a `MobileConnectionLookup`) and the Requirements Center gate (a
 *           `MobileRequirementsGate`), both passed by the caller (runway depends on neither `@stackra/infra-mobile` nor
 *           `@stackra/requirements`), before any checkout or write, only for a variant with `owner: "scope"` accounts.
 *           A build without a variant (a product app, including the product's picker app) meets none of the ADR 0545
 *           checks. Store submission and the scope theme's icon and splash (stackra-13) are not this job's;
 *           `buildOnly` skips the store account check and the own-account checks for a build that submits later, but
 *           not the Requirements Center gate, and never lets a variant through under a platform account. Store
 *           accounts arrive resolved (`storeAccountsOf`).
 * Runtime: node
 * Governing contract: ADR 0439 (decisions 2, 3, 7 and 8, and enforcement); ADR 0545 (decision 6 and enforcement, open
 *                     question 3); ADR 0352 (decision 3); ADR 0482; ADR 0180 and ADR 0344 (EAS builds); app-shells D3,
 *                     D13, D14; STA-3734; STA-3735.
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildConfig } from "@stackra/config";

import { RunwayConfig } from "#config/runway.config";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import { LINE_CHECKOUT_SETTINGS } from "#node/constants/line-checkout-settings.constant";
import { MOBILE_DEV_SETTINGS } from "#node/constants/mobile-dev-settings.constant";
import { MOBILE_ONBOARD_SETTINGS } from "#node/constants/mobile-onboard-settings.constant";
import { appleTeamEnvOf } from "#core/functions/apple-team-env-of.function";
import { easPreflight } from "#core/functions/eas-preflight.function";
import { EasProviderDriver } from "#node/drivers/eas-provider.driver";
import { capabilityConfig } from "#node/functions/capability-config.function";
import { checkPurposeStrings } from "#node/functions/check-purpose-strings.function";
import { checkoutLine } from "#node/functions/checkout-line.function";
import { checkoutMember } from "#node/functions/checkout-member.function";
import { easJsonOf } from "#node/functions/eas-json-of.function";
import { expoConfigOf } from "#node/functions/expo-config-of.function";
import { linkedNativeModules } from "#node/functions/linked-native-modules.function";
import { readRunway } from "#node/functions/read-runway.function";
import { requirementsGateMissingOf } from "#node/functions/requirements-gate-missing-of.function";
import { requirementsRefusalOf } from "#node/functions/requirements-refusal-of.function";
import { runProgram } from "#node/functions/run-program.function";
import { toolVersionOf } from "#node/functions/tool-version-of.function";
import { whiteLabelAccountProblems } from "#node/functions/white-label-account-problems.function";
import { whiteLabelRefusalOf } from "#node/functions/white-label-refusal-of.function";
import type { LineCheckout } from "#node/types/line-checkout.type";
import type { MobileCapability } from "#node/types/mobile-capability.type";
import type { MobileJobRequest } from "#node/types/mobile-job-request.type";
import type { MobileJobResult } from "#node/types/mobile-job-result.type";
import type { MobileMissingRequirement } from "#node/types/mobile-missing-requirement.type";

type Block = Record<string, unknown>;

/** The parsed JSON file at `file`, or `fallback` when it does not exist. */
function readJson(file: string, fallback?: Block): Block {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (fallback !== undefined && (error as { code?: string }).code === "ENOENT") return fallback;
    throw new RunwayUnresolvedError(`The mobile job cannot read ${file}`);
  }
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Block;
  } catch {
    // reported below
  }
  throw new RunwayInvalidError(file, [{ path: "", message: "Expected a JSON object" }]);
}

/** `block[key]` as an object. */
function blockOf(block: Block, key: string): Block {
  const value = block[key];
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Block)
    : {};
}

/**
 * Runs the mobile job for one app (and one scope).
 *
 * @param request - the repository, app, template checkout (or the line source to check it out from), commit,
 *        environment, store accounts and variant.
 * @throws RunwayInvalidError when the app is not in the runway `mobile`, is not white-label for a variant, needs a
 *         white-label entitlement the variant's scope does not hold, offers no mode a store account needs, lacks a
 *         store account for a platform it targets, has no EAS channel, or lists a capability the template line does
 *         not offer.
 * @throws RunwayUnresolvedError when ADR 0545 refuses a white-label build (a platform App Store account; a platform
 *         Google Play account while `whiteLabel.platform.playMemberBinaries` is off; under a scope's own account, no
 *         `connections` port, a Connection missing from the vault, an unknown or platform Apple team, a listing that
 *         does not name the member as seller and copyright holder, or an unanswered distinctness question), a
 *         white-label build under a scope's own store account has no Requirements Center gate (`requirements`) or the
 *         gate lists a required item not done, or a template file cannot be read.
 * @example
 * await runMobileJob({
 *   repository: ".", app: "staff", templateDir: ".stackra/mobile/staff", sha, environment: "production",
 *   stores: storeAccountsOf(root.mobile.staff),
 * });
 */
export async function runMobileJob(request: MobileJobRequest): Promise<MobileJobResult> {
  const { repository, app, templateDir, variant, stores } = request;
  const root = readRunway(join(repository, "runway.yaml"), "root");
  const entry = root.mobile?.[app];
  const at = `mobile.${app}`;
  if (entry === undefined) {
    throw new RunwayInvalidError("runway.yaml", [
      { path: at, message: "No such mobile app in the root runway" },
    ]);
  }

  const identity = { ...entry.identity, ...variant?.identity };
  const issues: RunwayIssue[] = [];
  const needs = [
    ...(identity.ios === undefined ? [] : (["app_store"] as const)),
    ...(identity.android === undefined ? [] : (["google_play"] as const)),
  ];
  if (needs.length === 0) {
    issues.push({ path: `${at}.identity`, message: "The app targets neither ios nor android" });
  }
  for (const store of request.buildOnly === true ? [] : needs) {
    if (!stores.some((account) => account.store === store)) {
      issues.push({ path: `${at}.stores`, message: `No account publishes to ${store}` });
    }
  }
  if (variant !== undefined) {
    const modes = entry.whiteLabel?.modes ?? ["managed", "bring-your-own"];
    if (entry.whiteLabel === undefined) {
      issues.push({ path: `${at}.whiteLabel`, message: "The app has no white-label variants" });
    }
    const required = entry.whiteLabel?.entitlement;
    if (required !== undefined && variant.entitlements?.includes(required) !== true) {
      issues.push({
        path: `${at}.whiteLabel.entitlement`,
        message: `The scope does not hold ${required}`,
      });
    }
    for (const account of stores) {
      const mode = account.owner === "scope" ? "bring-your-own" : "managed";
      if (!modes.includes(mode)) {
        issues.push({ path: `${at}.whiteLabel.modes`, message: `The app does not offer ${mode}` });
      }
    }
  }
  // A member is always packed afresh into templateDir, so it needs neither.
  if (entry.member === undefined && request.line === undefined && request.sha === undefined) {
    issues.push({
      path: "sha",
      message: "Name the commit checked out in templateDir, or pass line",
    });
  }
  // The environment's channel wins, so a staging build lands on `staging`, not on the app's production channel.
  const channel = root.environments?.[request.environment]?.mobile?.channel ?? entry.eas?.channel;
  if (channel === undefined) {
    issues.push({
      path: `${at}.eas.channel`,
      message: `Name the EAS channel the app builds on, or environments.${request.environment}.mobile.channel`,
    });
  }
  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);

  // ADR 0545 decision 6: a member's branded binary never publishes under the platform's App Store account (nor its
  // Google Play account while the product's setting is off), and publishes under the member's own accounts only once
  // its Connection, Apple team, listing and distinctness answers check out. A recorded `apple-guidelines.json` no
  // longer unlocks anything. A build without a variant (a product app, the picker app among them) is not asked.
  if (variant !== undefined) {
    const problems = await whiteLabelAccountProblems({
      entry,
      at,
      variant,
      stores,
      buildOnly: request.buildOnly === true,
      connections: request.connections,
    });
    if (problems.length > 0) throw new RunwayUnresolvedError(whiteLabelRefusalOf(problems));
  }

  // The Requirements Center gate (ADR 0545 open question 3): a member publishing its own branded app finishes the
  // required items for each store first. It runs before any checkout or write, also for a build that submits later
  // (`buildOnly`), so no own-account binary is built while items are open; it skips a product app (no variant) and
  // never asks about a platform-owned account.
  const ownStores = stores
    .filter((account) => account.owner === "scope")
    .map((account) => account.store);
  if (variant !== undefined && ownStores.length > 0) {
    const gate = request.requirements;
    // Fail closed: with no gate to ask, the job cannot know the required items are done.
    if (gate === undefined) throw new RunwayUnresolvedError(requirementsGateMissingOf(ownStores));
    const open: { store: string; missing: readonly MobileMissingRequirement[] }[] = [];
    for (const store of ownStores) {
      const missing = await gate({ scope: variant.scope, store });
      if (missing.length > 0) open.push({ store, missing });
    }
    // Every store's open items first, one refusal listing all of them.
    if (open.length > 0) throw new RunwayUnresolvedError(requirementsRefusalOf(open));
  }

  const run = request.run ?? runProgram;
  let template: LineCheckout | undefined;
  if (entry.member !== undefined) {
    template = await checkoutMember({ repository, member: entry.member, into: templateDir, run });
  } else if (request.line !== undefined && entry.template !== undefined) {
    template = await checkoutLine({
      ...request.line,
      line: entry.template,
      into: templateDir,
      git: true,
      run,
    });
  }

  const appJson = readJson(join(templateDir, "app.json"));
  // A template line must offer its capability catalogue; a member may have none, and then offers no flags.
  const catalogue = readJson(
    join(templateDir, "capabilities.json"),
    entry.member === undefined ? undefined : {},
  ) as Record<string, MobileCapability>;
  const capabilities = capabilityConfig(catalogue, entry.capabilities ?? [], `${at}.capabilities`);
  const config = expoConfigOf(blockOf(appJson, "expo"), {
    project: root.project,
    app,
    entry,
    capabilities,
    variant,
  });
  // Every purpose string the linked native modules need, in the base config and in each locale file it names, before
  // anything is written or built: Apple refuses an upload that links a protected API without one (ITMS-90683,
  // STA-3692), and finds out only after the build. The linked modules are the template's dependencies with the
  // modules they bring in (`expo` brings `expo-file-system`), less the ones the capability flags leave out of
  // autolinking. Only an app that goes to the App Store needs them: Android has no purpose strings, so an
  // Android-only app (no `identity.ios`) is never refused for an iOS key it will not ship.
  const linked = !needs.includes("app_store")
    ? []
    : linkedNativeModules(
        Object.keys(blockOf(readJson(join(templateDir, "package.json")), "dependencies")),
        capabilities.excludedModules,
      );
  const locales = Object.fromEntries(
    Object.entries(blockOf(config, "locales"))
      .filter((pair): pair is [string, string] => typeof pair[1] === "string")
      .map(([locale, file]) => [locale, readJson(join(templateDir, file))]),
  );
  const missing = checkPurposeStrings({ modules: linked, expo: config, locales });
  if (missing.length > 0) {
    throw new RunwayInvalidError(
      "app.json",
      missing.map((finding) => ({
        path:
          finding.locale === undefined ? "expo.ios.infoPlist" : `expo.locales.${finding.locale}`,
        message: finding.message,
      })),
    );
  }
  // Firebase config files from onboarding (ADR 0482 decision 5) travel into the checkout beside app.json.
  const assets = join(repository, entry.assets ?? `assets/mobile/${app}`);
  for (const platform of ["ios", "android"] as const) {
    const file = MOBILE_ONBOARD_SETTINGS.firebaseFiles[platform];
    if (!existsSync(join(assets, file))) continue;
    copyFileSync(join(assets, file), join(templateDir, file));
    config[platform] = { ...blockOf(config, platform), googleServicesFile: `./${file}` };
  }
  writeFileSync(
    join(templateDir, "app.json"),
    `${JSON.stringify({ ...appJson, expo: config }, null, 2)}\n`,
  );
  writeFileSync(
    join(templateDir, "eas.json"),
    `${JSON.stringify(
      easJsonOf(readJson(join(templateDir, "eas.json"), {}), {
        node: toolVersionOf(repository, "node"),
        pnpm: toolVersionOf(repository, "pnpm"),
        channel: channel as string,
      }),
      null,
      2,
    )}\n`,
  );

  const packageFile = join(templateDir, "package.json");
  const manifest = readJson(packageFile);
  const packages = request.packages ?? {};
  const names = Object.keys(packages);
  if (names.length > 0) {
    // The product packages build into the app from the registry; the template's product module imports them.
    manifest["dependencies"] = { ...blockOf(manifest, "dependencies"), ...packages };
    writeFileSync(
      join(templateDir, MOBILE_DEV_SETTINGS.productModules),
      [
        "// Written by Runway's mobile job from the root runway's packages; never committed to the template line.",
        ...names.map(
          (name, index) =>
            `import * as p${index} from ${JSON.stringify(`${name}/${MOBILE_DEV_SETTINGS.nativeExport.slice(2)}`)};`,
        ),
        "",
        `export const PRODUCT_MODULES: readonly { readonly register?: unknown; readonly default?: unknown }[] = [${names.map((_, index) => `p${index}`).join(", ")}];`,
        "",
      ].join("\n"),
    );
  }
  const expo = blockOf(manifest, "expo");
  const autolinking = blockOf(expo, "autolinking");
  const exclude = Array.isArray(autolinking["exclude"]) ? (autolinking["exclude"] as string[]) : [];
  writeFileSync(
    packageFile,
    `${JSON.stringify(
      {
        ...manifest,
        expo: {
          ...expo,
          autolinking: {
            ...autolinking,
            exclude: [...new Set([...exclude, ...capabilities.excludedModules])],
          },
        },
      },
      null,
      2,
    )}\n`,
  );

  // EAS loads the config plugins app.json names from the checkout's node_modules before it uploads, so a checkout
  // without an install fails ("Failed to resolve plugin for module ..."). The product's .npmrc maps the registry
  // scopes, for this install and the EAS worker's.
  if (!existsSync(join(templateDir, "node_modules"))) {
    const npmrc = join(repository, ".npmrc");
    if (existsSync(npmrc) && !existsSync(join(templateDir, ".npmrc"))) {
      copyFileSync(npmrc, join(templateDir, ".npmrc"));
    }
    await run("pnpm", [...MOBILE_DEV_SETTINGS.install], { cwd: templateDir });
  }

  let sha = request.sha;
  if (template !== undefined) {
    const author = LINE_CHECKOUT_SETTINGS.gitIdentity;
    await run("git", ["add", "--all"], { cwd: templateDir });
    await run(
      "git",
      [
        ...author,
        "commit",
        "--quiet",
        "--no-verify",
        "--message",
        `runway: ${at} on ${template.package}@${template.version}`,
      ],
      { cwd: templateDir },
    );
    sha = (await run("git", ["rev-parse", "HEAD"], { cwd: templateDir })).trim();
  }
  if (sha === undefined || sha === "") {
    throw new RunwayUnresolvedError(`The template checkout ${templateDir} has no commit to build`);
  }

  const target: DeployTarget = {
    id: `${request.environment}/mobile/${app}${variant === undefined ? "" : `/scope:${variant.scope}`}`,
    environment: request.environment,
    kind: DeployKind.Mobile,
    destination: "eas",
    settings: {
      release: "build",
      platform: needs.length === 2 ? "all" : needs[0] === "app_store" ? "ios" : "android",
    },
    scope: { mobile: { profile: channel } },
  };
  // The template checkout is any folder, which the config schema (folders inside the repository) refuses.
  // A merge-started build checks the non-interactive EAS sequence first and passes the app's Apple team variables
  // (STA-3701). A scope's variant signs under the scope's own store accounts, so the root app's team is never passed
  // to it and its sequence is the scope connection's (STA-3666).
  const eas = Object.assign(new EasProviderDriver(buildConfig(RunwayConfig)), {
    projectDir: templateDir,
    run,
    ...(variant === undefined
      ? {
          env: appleTeamEnvOf(entry),
          preflight: (action: "build" | "submit", platform: "ios" | "android" | "all") =>
            easPreflight({
              app,
              config: entry,
              platform,
              action,
              profile: channel as string,
              easJson: readJson(join(templateDir, "eas.json"), {}),
            }),
        }
      : {}),
  });
  const record = await eas.apply(target, sha);

  return {
    app,
    ...(variant === undefined ? {} : { scope: variant.scope }),
    config,
    record,
    stores,
    ...(template === undefined ? {} : { template }),
  };
}
