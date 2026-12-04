/**
 * Stackra file contract:
 * Purpose: `runwayProviders(root, cwd, members)`, the providers `stackra deploy` and `stackra promote` ship through:
 *          `encore-cloud` (only when the root still names an Encore app: the key retired in 0.34.0, read for one
 *          release), `eas`, `mintlify` and `cloudflare-workers`
 *          (limited to `members` when any are named). With `secrets.sync: on-deploy` the Workers provider gets the
 *          repository's runways (`readRunways`), so a Worker's declared secrets are read, in a proved CI job, from the
 *          sops scope the secrets-decrypt action put in this process's environment (ADR 0525).
 * Boundary: builds the providers and reads the runway files; changes nothing.
 * Runtime: node
 * Governing contract: ADR 0352 (decisions 1 and 3); ADR 0525; STA-606; STA-607.
 */
import { buildConfig } from "@stackra/config";
import { RunwayConfig } from "@stackra/runway";
import type { RootRunway, RunwayProvider } from "@stackra/runway";
import {
  CloudflareWorkersProviderDriver,
  EasProviderDriver,
  EncoreCloudProviderDriver,
  MintlifyProviderDriver,
  readRunways,
} from "@stackra/runway/node";

/**
 * Returns the providers for a repository root, in the order a target's destination is matched.
 *
 * @example
 * const providers = runwayProviders(readRunway("runway.yaml", "root"), process.cwd(), ["registry"]);
 */
export function runwayProviders(
  root: RootRunway,
  cwd: string,
  members: readonly string[] = [],
): RunwayProvider[] {
  // The engine app key is retired in 0.34.0 and no longer typed; an existing app's block is still read, for one
  // release, so a root that opted into the engine's cloud keeps deploying there. A non-string is no key.
  const legacy = root.providers?.["encore"]?.["app"];
  const encoreApp = typeof legacy === "string" ? legacy : undefined;
  const config = buildConfig(RunwayConfig, {
    values: encoreApp === undefined ? {} : { encoreApp },
  });
  // A repository without an Encore app (core) has no `encore-cloud` provider; a target naming it fails in `deploy()`.
  return [
    ...(encoreApp === undefined ? [] : [new EncoreCloudProviderDriver(config)]),
    new EasProviderDriver(config),
    new MintlifyProviderDriver(config),
    Object.assign(new CloudflareWorkersProviderDriver(), {
      root: cwd,
      only: [...members],
      // ADR 0525: with the sync on, a Worker's declared secrets are read in a proved CI job from the decrypted scope.
      ...(root.secrets?.sync === "on-deploy" ? { runways: readRunways(cwd) } : {}),
    }),
  ];
}
