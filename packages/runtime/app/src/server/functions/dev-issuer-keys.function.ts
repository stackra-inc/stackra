/**
 * Stackra file contract:
 * Purpose: `devIssuerKeys(config, environment)`, the dev issuer's public keys a server accepts dev tokens under
 *          (STA-2795): none when `BearerConfig.devKeys` is empty (the default, and every deployed environment), else
 *          the parsed JWK Set, but only when the running environment is `StackraEnvironment.Dev`, the developer machine
 *          `stackra dev` runs (ADR 0170 decision 5). The environment is the one reader's answer (`readEnvironment`,
 *          STA-2844), passed in by `createApp` and by `verifyCallToken`'s callers; no configuration value names it, so
 *          neither a values layer nor a host override can turn dev sign-in on. `createApp` calls it once at boot, so a
 *          deployment that carries the keys fails to start instead of answering dev tokens; `verifyCallToken` calls it
 *          per call.
 * Boundary: dev keys in any other environment (`test`, `preview`, `staging`, `production`) are refused with
 *           `ConfigInvalidError` naming `STACKRA_DEV_ISSUER_KEYS` and the environment, never a value. So is a set that
 *           is not JSON, holds no key or more than eight, or a key that is not a public ES256 key (P-256, `x` and `y`)
 *           with a `kid`, or that carries a private member (`d`): the private half never travels. The parsing, the
 *           gate and the per-configuration cache are `devIssuerSet`'s, which also reads the seeded dev user (STA-2810).
 * Runtime: node
 * Governing contract: ADR 0206 (decision 8, amendment of 2026-11-26: the dev issuer, accepted only in `dev`);
 *                     ADR 0296 (amendment 2026-11-26: the environment comes from the runtime only); ADR 0170
 *                     (decision 5); ADR 0295 (decision 10: a bad environment fails boot); STA-2844.
 */
import type { StackraEnvironment } from "@stackra/config";

import type { BearerConfig } from "#config/bearer.config";
import { devIssuerSet } from "#server/functions/dev-issuer-set.function";
import type { DevIssuerSet } from "#server/types/dev-issuer-set.type";

/**
 * The dev issuer's public keys under `config` in `environment`, or undefined when dev sign-in is off.
 *
 * @param config - the bearer configuration; only `devKeys` is read.
 * @param environment - the running environment, from the one reader (`readEnvironment`), never a configuration value.
 * @throws ConfigInvalidError when dev keys are set outside `dev`, or are not a public ES256 key set.
 * @example
 * const keys = devIssuerKeys(container.get(BearerConfig), readEnvironment(process.env, platform));
 */
export function devIssuerKeys(
  config: Pick<BearerConfig, "devKeys">,
  environment: StackraEnvironment,
): DevIssuerSet["keys"] | undefined {
  return devIssuerSet(config, environment)?.keys;
}
