/**
 * Stackra file contract:
 * Purpose: `latestStackraVersion(access)`, the newest published Stackra release: the `latest` of `@stackra/cli` in the
 *          registry catalogue the app's own registry setting names (`registryOrigin`: `--registry`, `STACKRA_REGISTRY`,
 *          the workspace `.npmrc`, then the Stackra registry). Every `@stackra/*` package releases at one version
 *          (ADR 0177 decision 5), so the CLI's is the release's. The default target of `stackra upgrade` and
 *          `stackra upgrade-notes`.
 * Boundary: reads the registry through `httpCatalogueClient` only (tests mock it); the licence token is sent only to
 *           that origin and never printed.
 * Runtime: node
 * Governing contract: ADR 0453 (decisions 1 and 10); ADR 0177 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import { CommandError } from "@stackra/console";

import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { UPGRADE_VERSION_PATTERN } from "#node/upgrade/constants/upgrade-version-pattern.constant";
import type { RegistryAccess } from "#node/types/registry-access.type";

/** The package whose `latest` names the release. */
const RELEASE_PACKAGE = "@stackra/cli";

/**
 * The latest release on the registry.
 *
 * @param access - the registry origin and licence token.
 * @throws CommandError when the registry has no `@stackra/cli` or its `latest` is not an exact version.
 * @example
 * await latestStackraVersion({ origin: "https://npm.figentra.com/", token: undefined }); // "0.37.0"
 */
export async function latestStackraVersion(access: RegistryAccess): Promise<string> {
  const item = await httpCatalogueClient(access).item(RELEASE_PACKAGE);
  if (item === null)
    throw new CommandError(
      `${access.origin} has no ${RELEASE_PACKAGE}: check the registry setting (--registry, STACKRA_REGISTRY or the @stackra:registry line of .npmrc), or pass --to <version>`,
    );
  if (!UPGRADE_VERSION_PATTERN.test(item.latest))
    throw new CommandError(
      `${RELEASE_PACKAGE}'s latest on ${access.origin} is ${item.latest}, not an exact version: pass --to <version>`,
    );
  return item.latest;
}
