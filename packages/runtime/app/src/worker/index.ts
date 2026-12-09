/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` runtime-target entry of @stackra/app: the Cloudflare Worker web `createApp`
 *          and its request types, and the Workers service runtime of ADR 0542 (`createWorkerService`, its route
 *          matcher, call answer, env resolution, platform report, defaults, errors and types), the one-Worker app
 *          bundle (`createWorkerBundle`, `WORKER_BUNDLE_DEFAULTS` and its types, ADR 0542 amendment of 2026-12-08,
 *          STA-3622) that serves every service of an app from one script, with the request
 *          guard base and the router's own configs (`CorsConfig`, `HttpConfig`, `VisitorConfig`) a Workers service binds,
 *          so a Worker never imports the Node-only `./server` entry for them, and `runController` (a raw controller
 *          behind the guard it declared, STA-3980), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports `.` through `#core/*` and `#config/*`, and the guard
 *           base through `#server/bases` (it imports only the container) and `runController` through its worker-safe
 *           `#server/functions` module; `.` never imports it.
 * Runtime: worker
 * Governing contract: ADR 0295 (decision 8); ADR 0127 2026-10-24 note (runtime-target entries); ADR 0542.
 */
export { CorsConfig } from "#config/cors.config";
export { HttpConfig } from "#config/http.config";
export { VisitorConfig } from "#config/visitor.config";
export { RequestGuard } from "#server/bases/request-guard.base";
export { runController } from "#server/functions/run-controller.function";
export { WORKER_BUNDLE_DEFAULTS } from "#worker/constants/worker-bundle-defaults.constant";
export { WORKER_DEV_RUN } from "#worker/constants/worker-dev-run.constant";
export { WORKER_PLATFORM } from "#worker/constants/worker-platform.constant";
export { WORKER_SERVICE_DEFAULTS } from "#worker/constants/worker-service-defaults.constant";
export { WorkerHandlerMissingError } from "#worker/errors/worker-handler-missing.error";
export { WorkerSecretMissingError } from "#worker/errors/worker-secret-missing.error";
export { answerWorkerCall } from "#worker/functions/answer-worker-call.function";
export { createApp } from "#worker/functions/create-app.function";
export { createWorkerBundle } from "#worker/functions/create-worker-bundle.function";
export { createWorkerService } from "#worker/functions/create-worker-service.function";
export { matchWorkerRoute } from "#worker/functions/match-worker-route.function";
export { resolveWorkerEnv } from "#worker/functions/resolve-worker-env.function";
export { workerDevRun } from "#worker/functions/worker-dev-run.function";
export type { WorkerApp } from "#worker/types/worker-app.type";
export type { WorkerAppOptions } from "#worker/types/worker-app-options.type";
export type { WorkerBundleMember } from "#worker/types/worker-bundle-member.type";
export type { WorkerBundleOptions } from "#worker/types/worker-bundle-options.type";
export type { WorkerBundleTick } from "#worker/types/worker-bundle-tick.type";
export type { WorkerCronHandler } from "#worker/types/worker-cron-handler.type";
export type { WorkerDevRun } from "#worker/types/worker-dev-run.type";
export type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
export type { WorkerInvocation } from "#worker/types/worker-invocation.type";
export type { WorkerInvocationScope } from "#worker/types/worker-invocation-scope.type";
export type { WorkerMessage } from "#worker/types/worker-message.type";
export type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";
export type { WorkerQueueHandler } from "#worker/types/worker-queue-handler.type";
export type { WorkerRequest } from "#worker/types/worker-request.type";
export type { WorkerRoute } from "#worker/types/worker-route.type";
export type { WorkerRouteMatch } from "#worker/types/worker-route-match.type";
export type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";
export type { WorkerSecretRef } from "#worker/types/worker-secret-ref.type";
export type { WorkerService } from "#worker/types/worker-service.type";
export type { WorkerServiceOptions } from "#worker/types/worker-service-options.type";
export type { WorkerUpgradeHandler } from "#worker/types/worker-upgrade-handler.type";
export type { WorkerVersionProof } from "#worker/types/worker-version-proof.type";
