/**
 * Stackra file contract:
 * Purpose: `runningEnvironment()`, the running environment of this server process through the one reader
 *          (`readEnvironment` of @stackra/config, STA-2844): `STACKRA_ENVIRONMENT` in `process.env` and what the
 *          serving platform reported to `providePlatformEnvironment`. `createApp` boots with it and the dev sign-in asks it on
 *          every call (`BearerTokenGuard`, `CallAuthenticator`), so the boot and the calls give the same answer and no
 *          configuration value takes part (STA-2795). On the Workers target the isolate settles its environment once at boot
 *          through the same reader (`createWorkerService`, ADR 0542) and this answers that value, so the calls agree
 *          with the boot there too.
 * Boundary: reads `process.env` and `PLATFORM_ENVIRONMENT_HOST` only, and only through the reader; throws the reader's
 *           `ConfigInvalidError` (a typo, `dev` or `test` on a deployed platform or on a platform that is no developer
 *           machine, a platform that reports nothing).
 *           Exported from `./server` (V7), so a service's generated boot asks the same reader before it seeds in dev.
 * Runtime: node
 * Governing contract: ADR 0296 (amendment 2026-11-26: the environment comes from the runtime only); ADR 0206
 *                     (amendment of 2026-11-26: the dev issuer); STA-2844; STA-2795; ADR 0542 (decision 1).
 */
import { readEnvironment } from "@stackra/config";
import type { StackraEnvironment } from "@stackra/config";

import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";

/**
 * The environment this process runs as.
 *
 * @throws ConfigInvalidError when the reader refuses the variable or the platform.
 * @example
 * const keys = devIssuerKeys(config, runningEnvironment()); // undefined in every deployed environment
 */
export function runningEnvironment(): StackraEnvironment {
  // The Workers target settled it at boot; the engine target never sets `settled`, so it reads `process.env` as before.
  return (
    PLATFORM_ENVIRONMENT_HOST.settled ??
    readEnvironment(process.env, PLATFORM_ENVIRONMENT_HOST.current)
  );
}
