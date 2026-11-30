/**
 * Stackra file contract:
 * Purpose: `devSignInUser(container)`, the seeded dev user of a service run by `stackra dev` (STA-2810): the `usr_` id
 *          the dev issuer's key set names (`devIssuerSet`), so the service's generated boot can give that one user a
 *          role locally (`seedDevOwner` of @stackra/iam) and the example actions answer instead of 403.
 * Boundary: dev only, by the one environment reader: undefined when the container binds no `BearerConfig` or it holds
 *           no dev keys (every deployed environment, a test run, the seed entry), without reading the environment;
 *           otherwise the running environment comes from `runningEnvironment()` (`readEnvironment` with what the
 *           platform reported), never a configuration value or a default, and dev keys anywhere but `dev` throw
 *           `ConfigInvalidError` (`createApp` already refuses to boot with them). It reads; it seeds nothing itself.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer, accepted only in `dev`); ADR 0296 (amendment
 *                     2026-11-26: the environment comes from the runtime only); ADR 0208 (snapshots); STA-2810.
 */
import type { Container } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import { BearerConfig } from "#config/bearer.config";
import { devIssuerSet } from "#server/functions/dev-issuer-set.function";
import { runningEnvironment } from "#server/functions/running-environment.function";

/**
 * The seeded dev user under `stackra dev`, or undefined.
 * @param container - the booted container.
 * @throws ConfigInvalidError when dev keys are set outside `dev`, or the reader refuses the environment.
 * @example
 * const user = devSignInUser(container);
 * if (user !== undefined) await seedDevOwner(container, user);
 */
export function devSignInUser(container: Container): PublicId<"usr"> | undefined {
  if (!container.has(BearerConfig)) return undefined;
  const config = container.get(BearerConfig);
  if (config.devKeys.trim() === "") return undefined;
  return devIssuerSet(config, runningEnvironment())?.user;
}
