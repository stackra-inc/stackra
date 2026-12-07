/**
 * Stackra file contract:
 * Purpose: `runDeployProduct(context)`, the run of `stackra deploy --product --env <environment> [--dry-run]
 *          [--surfaces-only|--mobile-only]
 *          [--approved] [--first-release] [--pr <n>]` at a product root: publishes the built web surfaces to the edge, lists the
 *          landing seeds and submits the mobile builds (Runway's `deployProduct`); `--mobile-only` submits the mobile
 *          builds alone and needs none of the edge facts, and an Android build waits while Play has no release. The OS facts come from flags or the
 *          deploy job's environment: `--assets-bucket`/`STACKRA_ASSETS_BUCKET`, `--assets-origin`/`STACKRA_ASSETS_ORIGIN`,
 *          `--kv-namespace`/`STACKRA_EDGE_KV_NAMESPACE`, `--served`/`STACKRA_SERVED_SHELLS` and
 *          `--canary-scopes`/`STACKRA_CANARY_SCOPES` (comma lists), `--region`. A dry run fills what is missing with
 *          stand-ins (the served lines from the build) and records everything. `--pr`/`STACKRA_PULL_REQUEST` deploys
 *          that pull request's preview (`--env preview`): its own host, the 7-day rows, no canary (ADR 0289 decision 7).
 * Boundary: the CLI gathers the facts and the platform store accounts (`mobile.<app>.stores`) and delegates; an
 *           environment whose runway names an approval deploys only from the CI job behind that GitHub environment,
 *           proved by the job's OIDC token (`proveApproval`); `--approved` is still parsed and proves nothing
 *           (ADR 0468, STA-2100).
 * Runtime: node
 * Governing contract: ADR 0436 (decisions 4 and 13); ADR 0437; ADR 0439 (decision 7); ADR 0170 (approvals); ADR 0482;
 *                     ADR 0468.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { buildConfig } from "@stackra/config";
import { RunwayEnvironment } from "@stackra/runway";
import {
  cloudflareAccountEnv,
  deployProduct,
  EdgeKvConfig,
  GooglePlayConsoleDriver,
  PRODUCT_BUILD_SETTINGS,
  readRunway,
  WranglerEdgeKvDriver,
} from "@stackra/runway/node";
import type { MobileStoreAccount, ProductBuild } from "@stackra/runway/node";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { deployFact } from "#node/product/functions/deploy-fact.function";
import { proveApproval } from "#node/runway-deploy/functions/prove-approval.function";
import type { CliContext } from "#node/types/cli-context.type";

/** A pull request number: a positive integer in plain digits. */
const PULL_REQUEST_NUMBER = /^[1-9]\d*$/;

/** A comma list; a list with no item counts as missing. */
function list(value: string | undefined): string[] | undefined {
  const items =
    value
      ?.split(",")
      .map((item) => item.trim())
      .filter((item) => item !== "") ?? [];
  return items.length === 0 ? undefined : items;
}

/** `name=value` pairs of a comma list. */
function pairs(value: string | undefined): [string, string][] {
  return (list(value) ?? []).flatMap((item) => {
    const at = item.indexOf("=");
    return at < 1
      ? []
      : [[item.slice(0, at).trim(), item.slice(at + 1).trim()] as [string, string]];
  });
}

/**
 * The wrangler KV writer, run with the Cloudflare account the runway names: a literal id is set, a `ref:` id leaves
 * the job's `CLOUDFLARE_ACCOUNT_ID` in place, and an unresolved one refuses (STA-2124).
 */
function edgeKv(
  namespace: string,
  accountId: string | number | boolean | undefined,
): WranglerEdgeKvDriver {
  const kv = new WranglerEdgeKvDriver(
    buildConfig(EdgeKvConfig, { values: { namespaceId: namespace } }),
  );
  const env = cloudflareAccountEnv(accountId);
  if (env !== undefined) kv.env = env;
  return kv;
}

/**
 * Deploys the built product and resolves with the exit code.
 *
 * @throws CliUsageError when the environment is missing or unknown, or a real deploy lacks an OS fact.
 * @example
 * await runDeployProduct({ ...context, values: { product: true, env: "staging" } });
 */
export async function runDeployProduct(context: CliContext): Promise<number> {
  const { cwd, io, values } = context;
  const environment = values["env"];
  if (
    typeof environment !== "string" ||
    !(Object.values(RunwayEnvironment) as string[]).includes(environment)
  )
    throw new CliUsageError(
      `name the environment: --env <${Object.values(RunwayEnvironment).join("|")}>`,
    );
  const dryRun = values["dry-run"] === true;
  const root = readRunway(join(cwd, "runway.yaml"), "root");
  const manifest = join(cwd, PRODUCT_BUILD_SETTINGS.manifest);
  const build = existsSync(manifest)
    ? (JSON.parse(readFileSync(manifest, "utf8")) as ProductBuild)
    : undefined;

  const bucket =
    deployFact(values, "assets-bucket", "STACKRA_ASSETS_BUCKET") ??
    (dryRun ? "dry-run" : undefined);
  const origin =
    deployFact(values, "assets-origin", "STACKRA_ASSETS_ORIGIN") ??
    (dryRun ? "https://assets.example.invalid" : undefined);
  const namespace = deployFact(values, "kv-namespace", "STACKRA_EDGE_KV_NAMESPACE");
  const served =
    list(deployFact(values, "served", "STACKRA_SERVED_SHELLS")) ??
    (dryRun && build !== undefined
      ? Object.values(build.surfaces).map((surface) => surface.shell.line.split("/")[1] ?? "")
      : undefined);
  const canaryScopes = list(deployFact(values, "canary-scopes", "STACKRA_CANARY_SCOPES"));
  const pr = deployFact(values, "pr", "STACKRA_PULL_REQUEST");
  // Digits only: Number() would also take "1e3" and "0x10".
  if (pr !== undefined && !PULL_REQUEST_NUMBER.test(pr))
    throw new CliUsageError(`--pr is a pull request number, not "${pr}"`);
  const pullRequest = pr === undefined ? undefined : Number(pr);
  const mobileOnly = values["mobile-only"] === true;
  if (mobileOnly && values["surfaces-only"] === true)
    throw new CliUsageError("pass --surfaces-only or --mobile-only, not both");
  // A mobile-only deploy publishes no surface, so it needs none of the edge facts.
  const missing = mobileOnly
    ? []
    : [
        ...(bucket === undefined ? ["--assets-bucket"] : []),
        ...(origin === undefined ? ["--assets-origin"] : []),
        ...(namespace === undefined && !dryRun ? ["--kv-namespace"] : []),
        ...(served === undefined ? ["--served"] : []),
      ];
  if (missing.length > 0)
    throw new CliUsageError(`name ${missing.join(", ")} (or their STACKRA_* variables)`);

  const stores = Object.fromEntries(
    Object.entries(root.mobile ?? {}).map(([app, entry]) => {
      const accounts: MobileStoreAccount[] = [
        ...(entry.stores?.apple?.account === undefined
          ? []
          : [
              {
                store: "app_store" as const,
                owner: "platform" as const,
                account: entry.stores.apple.account,
              },
            ]),
        ...(entry.stores?.google?.account === undefined
          ? []
          : [
              {
                store: "google_play" as const,
                owner: "platform" as const,
                account: entry.stores.google.account,
              },
            ]),
      ];
      return [app, accounts];
    }),
  );
  // Public values the app-link files publish: `STACKRA_APPLE_TEAMS=figentra=ABCDE12345,...` and
  // `STACKRA_ANDROID_CERTIFICATES=staff=AA:BB|CC:DD,...` (fingerprints separated by `|`).
  const appleTeams = pairs(process.env["STACKRA_APPLE_TEAMS"]);
  const androidCertificates = pairs(process.env["STACKRA_ANDROID_CERTIFICATES"]);
  const appLinks = {
    ...(appleTeams.length === 0 ? {} : { appleTeams: Object.fromEntries(appleTeams) }),
    ...(androidCertificates.length === 0
      ? {}
      : {
          androidCertificates: Object.fromEntries(
            androidCertificates.map(([app, prints]) => [app, prints.split("|")]),
          ),
        }),
  };
  const accountId = root.providers?.cloudflare?.accountId;
  const region = deployFact(values, "region", "STACKRA_REGION");
  const deploy = await deployProduct({
    repository: cwd,
    environment: environment as RunwayEnvironment,
    // The job's OIDC token proves the approval, never the `--approved` flag (STA-2100).
    approved: !dryRun && (await proveApproval(root, environment, "deploys")),
    ...(namespace === undefined || dryRun || mobileOnly
      ? {}
      : { kv: edgeKv(namespace, accountId) }),
    assets: { bucket: bucket ?? "", origin: origin ?? "" },
    served: served ?? [],
    ...(canaryScopes === undefined ? {} : { canaryScopes }),
    ...(pullRequest === undefined ? {} : { pullRequest }),
    firstRelease: values["first-release"] === true || (dryRun && canaryScopes === undefined),
    ...(region === undefined ? {} : { region }),
    ...(Object.keys(appLinks).length === 0 ? {} : { appLinks }),
    stores,
    surfacesOnly: values["surfaces-only"] === true,
    mobileOnly,
    ...(dryRun ? {} : { play: new GooglePlayConsoleDriver() }),
    dryRun,
  });
  io.out(
    `deployed ${deploy.product} ${deploy.sha.slice(0, 12)} to ${environment}${dryRun ? " (dry run)" : ""}: ${deploy.surfaces.written.length} KV row(s), ${deploy.surfaces.uploaded.length} upload(s), ${Object.values(deploy.submitted).flat().length} mobile submission(s)\n`,
  );
  for (const reason of Object.values(deploy.held ?? {})) io.out(`held: ${reason}\n`);
  for (const [surface, documents] of Object.entries(deploy.seeds))
    io.out(
      `landing ${surface}: ${documents.length} seed document(s) listed; the import into experience is not wired yet\n`,
    );
  if (deploy.surfaces.host !== undefined) io.out(`preview: https://${deploy.surfaces.host}\n`);
  io.out(`wrote ${PRODUCT_BUILD_SETTINGS.deployManifest(environment)}\n`);
  return 0;
}
