/**
 * Stackra file contract:
 * Purpose: `runwayProviders(root, cwd, members, log)`, the providers `stackra deploy` and `stackra promote` ship
 *          through: `encore-cloud` (only when the engine-cloud app id is configured: `RunwayConfig.encoreApp`, from
 *          the job's environment; the runway file's engine block is removed in 0.34.0 and never read), `eas`,
 *          `mintlify`, `cloudflare-workers` (limited to `members` when any are named) and `compose`, the self-hosted
 *          default, on the Docker host the root runway names for the environment (`targets.compose.hosts`, over SSH)
 *          or else the one the command runs on (`ComposeProviderDriver`, given gen's build-folder export and the run's
 *          line logger, STA-3273), then `cloudflare-wfp` last. With `secrets.sync: on-deploy` the Workers provider gets
 *          the repository's runways (`readRunways`), so a Worker's declared secrets are read, in a proved CI job, from
 *          the sops scope the secrets-decrypt action put in this process's environment (ADR 0525). The Workers provider
 *          also gets gen's exporter (`genWorkerExporter`), so a generated service member's Workers build is exported
 *          from the checked-out commit before it ships (ADR 0542); gen's lines go to standard error with the deploy
 *          log. It gets gen's gateway writer too (`genGatewayExporter`), so the product's API gateway module is written
 *          from Runway's plan before the gateway ships (STA-3827).
 *          `cloudflare-wfp` (ADR 0542 amendment of 2026-12-08, STA-3622) gets the same exporter: it bundles an
 *          app's services into one Workers for Platforms user Worker.
 * Boundary: builds the providers and reads the runway files; changes nothing. The CLI is where gen and Runway meet:
 *           Runway never imports gen, so the Workers, Workers for Platforms and compose providers get gen's exporters
 *           here (ADR 0352: gen is Runway's build step).
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1 and 3); ADR 0525; STA-606; STA-607; ADR 0542 (decision 2, amendment of
 *                     2026-12-08); STA-3273.
 */
import { buildConfig } from "@stackra/config";
import { experimentalExportBuildFolder } from "@stackra/gen/node";
import { RunwayConfig } from "@stackra/runway";
import type { RootRunway, RunwayProvider } from "@stackra/runway";
import {
  CloudflareWfpProviderDriver,
  CloudflareWorkersProviderDriver,
  ComposeProviderDriver,
  EasProviderDriver,
  EncoreCloudProviderDriver,
  MintlifyProviderDriver,
  readRunways,
} from "@stackra/runway/node";

import { genGatewayExporter } from "#node/runway-deploy/functions/gen-gateway-exporter.function";
import { genWorkerExporter } from "#node/runway-deploy/functions/gen-worker-exporter.function";

/**
 * Returns the providers for a repository root, in the order a target's destination is matched.
 *
 * @param root - the root runway, read with Runway's defaults and the hosting preset.
 * @param cwd - the repository root the command runs at.
 * @param members - the Worker members `--member` names; every member when empty.
 * @param log - where a provider's progress lines go (the compose provider's build and up); dropped when absent.
 * @example
 * const providers = runwayProviders(readRunway("runway.yaml", "root"), process.cwd(), ["registry"]);
 */
export function runwayProviders(
  root: RootRunway,
  cwd: string,
  members: readonly string[] = [],
  log: (line: string) => void = () => undefined,
): RunwayProvider[] {
  // The engine-cloud app id is configuration (`RunwayConfig.encoreApp`, from the job's environment), never the runway
  // file: the root's engine block is removed in 0.34.0 and every Runway reader refuses it, so nothing is read from it.
  const config = buildConfig(RunwayConfig, { env: process.env });
  // A repository without an app id (core) has no `encore-cloud` provider; a target naming it fails in `deploy()`.
  return [
    ...(config.encoreApp === "" ? [] : [new EncoreCloudProviderDriver(config)]),
    new EasProviderDriver(config),
    new MintlifyProviderDriver(config),
    Object.assign(new CloudflareWorkersProviderDriver(), {
      root: cwd,
      only: [...members],
      // Runway never imports gen: the CLI hands it gen's Workers export, with gen's lines on standard error.
      exportWorker: genWorkerExporter({
        out: (text) => void process.stderr.write(text),
        err: (text) => void process.stderr.write(text),
        inherit: false,
      }),
      // STA-3827: gen writes the product's API gateway module from Runway's plan.
      exportGateway: genGatewayExporter(),
      // ADR 0525: with the sync on, a Worker's declared secrets are read in a proved CI job from the decrypted scope.
      ...(root.secrets?.sync === "on-deploy" ? { runways: readRunways(cwd) } : {}),
    }),
    // The self-hosted default needs no cloud account: it builds and runs on the environment's Docker host, the one the
    // root runway names (over SSH) or else this one (STA-3273).
    Object.assign(new ComposeProviderDriver(), {
      root: cwd,
      exportBuildFolder: experimentalExportBuildFolder,
      log,
    }),
    // One Worker per app in a Workers for Platforms dispatch namespace: every bundled service exported by gen first.
    Object.assign(new CloudflareWfpProviderDriver(), {
      root: cwd,
      exportWorker: genWorkerExporter({
        out: (text) => void process.stderr.write(text),
        err: (text) => void process.stderr.write(text),
        inherit: false,
      }),
    }),
  ];
}
