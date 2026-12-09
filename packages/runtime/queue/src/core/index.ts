/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/queue (`Backoff`, re-exported from @stackra/contracts, and
 *          `queues` for the template, `JOB_BACKOFF` for the outbox and workflow retries, the queue service,
 *          the memory driver, the `JobDispatcher` driver, the job registration, the refusals, the heartbeat sender with
 *          its configuration and job-name formula, the configuration with its shape and shipped schema, and the
 *          in-process worker of a self-hosted target (`startInProcessQueueWorker`, with its switch
 *          `IN_PROCESS_QUEUE_WORKER`, STA-3273) until `stackra gen` writes the entry barrels (STA-339).
 *          `QueueHealthIndicatorDriver` is the `/readyz` probe.
 * Boundary: names each re-export and declares nothing. The shipped schema is re-exported under its generated name
 *           (`QueueConfig$`, `HeartbeatConfig$`). The defaults, the job registry, the job plan and the driver-name list
 *           stay internal. The port is `./contracts`'; the worker and the Postgres driver are `./node`'s. Nothing here
 *           touches a database.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note.
 */
// One home for the curve (stackra-223): re-exported for the template and its generated `#stackra/queues`.
export { Backoff } from "@stackra/contracts";
export { BrokerConfig } from "#config/broker.config";
export { HeartbeatConfig } from "#config/heartbeat.config";
export { QueueConfig } from "#config/queue.config";
export { BROKER_CONFIG_SCHEMA as BrokerConfig$ } from "#core/constants/broker-config-schema.constant";
export { HEARTBEAT_CONFIG_SCHEMA as HeartbeatConfig$ } from "#core/constants/heartbeat-config-schema.constant";
export { QUEUE_CONFIG_SCHEMA as QueueConfig$ } from "#core/constants/queue-config-schema.constant";
export { IN_PROCESS_QUEUE_WORKER } from "#core/constants/in-process-queue-worker.constant";
export { JOB_BACKOFF } from "#core/constants/job-backoff.constant";
export { MemoryBrokerPublisherDriver } from "#core/drivers/memory-broker-publisher.driver";
export { MemoryQueueDriver } from "#core/drivers/memory-queue.driver";
export { QueueHealthIndicatorDriver } from "#core/drivers/queue-health-indicator.driver";
export { QueueJobDispatcherDriver } from "#core/drivers/queue-job-dispatcher.driver";
export { TopicBrokerPublisherDriver } from "#core/drivers/topic-broker-publisher.driver";
export { JobOutcome } from "#core/enums/job-outcome.enum";
export { JobClaimNotLoadedError } from "#core/errors/job-claim-not-loaded.error";
export { JobIsolationMissingError } from "#core/errors/job-isolation-missing.error";
export { JobNotDueError } from "#core/errors/job-not-due.error";
export { JobRowIsolationMissingError } from "#core/errors/job-row-isolation-missing.error";
export { JobSettledError } from "#core/errors/job-settled.error";
export { JobTimedOutError } from "#core/errors/job-timed-out.error";
export { ScopeNotPlatformWrittenError } from "#core/errors/scope-not-platform-written.error";
export { UnknownJobError } from "#core/errors/unknown-job.error";
export { assertPlatformScope } from "#core/functions/assert-platform-scope.function";
export { callerScopeOf } from "#core/functions/caller-scope-of.function";
export { heartbeatName } from "#core/functions/heartbeat-name.function";
export { queues } from "#core/functions/queues.function";
export { registerBrokerTopics } from "#core/functions/register-broker-topics.function";
export { registerJobs } from "#core/functions/register-jobs.function";
export { startInProcessQueueWorker } from "#core/functions/start-in-process-queue-worker.function";
export { BrokerOptions } from "#core/schemas/broker-options.schema";
export { HeartbeatOptions } from "#core/schemas/heartbeat-options.schema";
export { QueueOptions } from "#core/schemas/queue-options.schema";
export { HeartbeatService } from "#core/services/heartbeat.service";
export { QueueService } from "#core/services/queue.service";
export type { BrokerTopic } from "#core/types/broker-topic.type";
export type { InProcessQueueWorker } from "#core/types/in-process-queue-worker.type";
export type { InProcessQueueWorkerOptions } from "#core/types/in-process-queue-worker-options.type";
export type { JobFairnessOptions } from "#core/types/job-fairness-options.type";
export type { JobLink } from "#core/types/job-link.type";
export type { JobRun } from "#core/types/job-run.type";
export type { PushOptions } from "#core/types/push-options.type";
export type { QueueNames } from "#core/types/queue-names.type";
