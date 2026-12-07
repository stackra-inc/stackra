/**
 * Stackra file contract:
 * Purpose: `devSignInScope(container)`, the dev scope of a service run by `stackra dev` (STA-2829): the `scp_` id the
 *          dev issuer's key set names in its `stackra_dev_scope` member (`devIssuerSet`), so the service's generated
 *          boot can add that node under the scope root and give the seeded dev user owner there. `stackra dev token`
 *          acts in that scope by default, so the token's writes have a scope to own them.
 * Boundary: dev only, by the one environment reader, exactly as `devSignInUser`: undefined when the container binds no
 *           `BearerConfig` or it holds no dev keys (every deployed environment, a test run, the seed entry), without
 *           reading the environment; dev keys anywhere but `dev` throw `ConfigInvalidError`. It reads; it seeds
 *           nothing.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer, accepted only in `dev`); ADR 0296 (amendment
 *                     2026-11-26: the environment comes from the runtime only); ADR 0208 (snapshots); STA-2829.
 */
import type { Container } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { BearerConfig } from "#config/bearer.config";
import { devIssuerSet } from "#server/functions/dev-issuer-set.function";
import { runningEnvironment } from "#server/functions/running-environment.function";

/**
 * The workspace's dev scope under `stackra dev`, or undefined.
 * @param container - the booted container.
 * @throws ConfigInvalidError when dev keys are set outside `dev`, or the reader refuses the environment.
 * @example
 * const scope = devSignInScope(container); // "scp_…" under stackra dev, undefined everywhere else
 */
export function devSignInScope(
  container: Pick<Container, "get" | "has">,
): PublicId<"scp"> | undefined {
  if (!container.has(BearerConfig)) return undefined;
  const config = container.get(BearerConfig);
  if (config.devKeys.trim() === "") return undefined;
  return devIssuerSet(config, runningEnvironment())?.scope;
}
