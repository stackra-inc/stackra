/**
 * Stackra file contract:
 * Purpose: `PLATFORM_ENVIRONMENT_HOST`, what the serving platform reported about where this process runs, held between
 *          `providePlatformEnvironment` (the generated Encore `environment.ts`) and the server `createApp`, which reads
 *          the running environment through `readEnvironment` with it (STA-2844). On the Workers target
 *          (`createWorkerService`, ADR 0542) it also holds the environment the isolate settled at boot (`settled`),
 *          read once through the same reader from the Worker's bindings, because a Worker has no `process.env` the
 *          reader could be asked again.
 * Boundary: internal; written only by `providePlatformEnvironment` (`current`) and the Workers service runtime
 *           (`current` and `settled`). One platform per process or isolate, like the database url. `settled` stays
 *           unset on the engine target, so `runningEnvironment` there reads `process.env` exactly as before.
 * Runtime: node
 * Governing contract: ADR 0014 (decision 5: the runtime provides what it owns); ADR 0296 (amendment 2026-11-26);
 *                     STA-2844; ADR 0542 (decision 1: the Workers target).
 */
import type { PlatformEnvironment, StackraEnvironment } from "@stackra/config";

/** The platform's report, or undefined before `providePlatformEnvironment` (a hand-built app, a unit test). */
export const PLATFORM_ENVIRONMENT_HOST: {
  current: PlatformEnvironment | undefined;
  settled?: StackraEnvironment | undefined;
} = {
  current: undefined,
};
