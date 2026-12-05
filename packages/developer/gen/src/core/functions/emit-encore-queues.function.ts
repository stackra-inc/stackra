/**
 * Stackra file contract:
 * Purpose: `emitEncoreQueues`, a service's broker-delivered queues (`stackra-encore/<member>/queues.ts`): one Encore
 *          Pub/Sub `Topic` per queue its job actions name, registered with `registerBrokerTopics` as `queue.<name>`
 *          so a broker-delivered queue driver publishes each job to it, and one `Subscription` per topic that runs each
 *          delivered job through `QueueWorkerService.process` in the server app. It also starts the in-process
 *          worker (`startInProcessQueueWorker`), which with `STACKRA_QUEUE_WORKER=in-process` (Runway's Compose
 *          target) works each of those queues' stored jobs with `QueueWorkerService.work` in every replica, since a
 *          self-hosted host has no separate worker deployment (STA-3273, round 4); without the switch it does nothing.
 * Boundary: pure; reads the manifest's job actions, the hosted packages' included; a job without a queue runs on
 *           `default`, the queue package's default. Written only for a service with a job action. Topic and
 *           subscription names carry the member key (or are the ones the manifest locks or adopts, STA-2933), so two services' `default` queues never share a topic. Delivery
 *           is at least once: the worker's Idempotency-Key per job makes a repeat replay. The message body is the
 *           queued job as JSON; its `runAt` is read back into a date. Which driver publishes is runtime
 *           configuration; the topics cost nothing while no driver uses them. A subscription's ack deadline is the
 *           largest `visibilityTimeoutSeconds` the service's runway gives the queue in any environment
 *           (`queueAckDeadline`), since Encore reads it when it builds the app; with none set, Encore's default
 *           (30 seconds) applies. Encore always gives a subscription a dead-letter queue once its retries run out
 *           (`checkQueueSettings` warns of a runway `dlq: false`).
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 1, 3 and 6: Encore Pub/Sub in SaaS); ADR 0266 (decision 4.3:
 *                     encore-pubsub); ADR 0136 (decision 3: jobs derive their Idempotency-Keys); ADR 0091 and 0124;
 *                     ADR 0296 (a member's runway sizes its own queues, STA-2050); the 2026-12-04 loop 1 plan,
 *                     step 10, item A3 (STA-3273).
 */
import type { StackraManifest } from "@stackra/contracts";
import { camelCase } from "@stackra/support";

import { BROKER_MESSAGE_IMPORT } from "#core/constants/broker-message-import.constant";
import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreSetupImports } from "#core/functions/encore-setup-imports.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { jobQueues } from "#core/functions/job-queues.function";
import { queueAckDeadline } from "#core/functions/queue-ack-deadline.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The broker queue file of a service, or undefined when it has no job action.
 *
 * @example
 * emitEncoreQueues(ir, manifest)?.path; // "stackra-encore/billing/queues.ts"
 */
export function emitEncoreQueues(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.layout !== "service") return undefined;
  const queues = jobQueues(manifest);
  if (queues.length === 0) return undefined;

  const rows = queues.map((queue) => {
    return {
      queue,
      name: encoreNameOf(manifest, "topic", `queue.${queue}`),
      subscription: encoreNameOf(manifest, "subscription", `queue.${queue}`),
      topic: camelCase(`queue_${queue.replaceAll(/[^A-Za-z0-9]+/g, "_")}`),
      ackDeadline: queueAckDeadline(ir, queue),
    };
  });
  const header = generatedHeader({
    from: "stackra.manifest.json (the job actions and their queues)",
    purpose: `the broker-delivered queues of ${ir.package}: one Pub/Sub topic and subscription per queue.`,
    boundary:
      "a delivered job runs through the server app's handlers and the queue worker, so the action pipeline, the " +
      "job actor and the job's Idempotency-Key apply as for a stored job.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/queues.ts`,
    content: [
      header,
      ...encoreSetupImports(ir),
      'import { registerBrokerTopics, startInProcessQueueWorker } from "@stackra/queue";',
      'import type { QueuedJob } from "@stackra/queue/contracts";',
      'import { QueueWorkerService } from "@stackra/queue/node";',
      'import { Publisher, Subscription, Topic } from "encore.dev/pubsub";',
      "",
      BROKER_MESSAGE_IMPORT,
      ENCORE_APP_IMPORT,
      "",
      "/** The queued job a message carries, with its run time read back into a date. */",
      "function jobOf(message: BrokerMessage): QueuedJob {",
      "  const job = message.body as QueuedJob & { readonly runAt: string | Date };",
      "  return { ...job, runAt: new Date(job.runAt) };",
      "}",
      "",
      ...rows.flatMap(({ queue, name, subscription, topic, ackDeadline }) => [
        `/** The jobs of the \`${queue}\` queue. */`,
        `export const ${topic} = new Topic<BrokerMessage>(${JSON.stringify(name)}, {`,
        '  deliveryGuarantee: "at-least-once",',
        "});",
        "",
        `/** Runs each delivered job of \`${queue}\` through the worker. */`,
        `export const ${topic}Subscription = new Subscription(${topic}, ${JSON.stringify(subscription)}, {`,
        "  handler: (message) =>",
        "    app.handlers.run(async (container) => {",
        "      await container.get(QueueWorkerService).process(jobOf(message));",
        "    }),",
        // The runway's visibility timeout: how long a delivery runs before Encore hands it out again.
        ...(ackDeadline === undefined ? [] : [`  ackDeadline: "${ackDeadline}s",`]),
        "});",
        "",
      ]),
      // Encore refuses a bare topic handed around as a value ("invalid topic usage"); a publisher ref is how it may go.
      // Only a process that hosts this member registers them (STA-3273).
      "if (app.hosted !== false)",
      "  registerBrokerTopics([",
      ...rows.map(
        ({ queue, topic }) =>
          `    { name: ${JSON.stringify(`queue.${queue}`)}, topic: ${topic}.ref<Publisher<BrokerMessage>>() },`,
      ),
      "  ]);",
      "",
      "// The self-hosted worker: with STACKRA_QUEUE_WORKER=in-process (Runway's Compose target) no worker deployment",
      "// exists, so every replica works this member's stored jobs of each queue; the Postgres driver hands each job",
      "// to one worker (FOR UPDATE SKIP LOCKED). Without the switch it does nothing; a process that does not host this",
      "// member (STACKRA_HOSTED_SERVICES) starts no worker for it.",
      "if (app.hosted !== false)",
      "  startInProcessQueueWorker({",
      `    queues: ${JSON.stringify(queues)},`,
      "    work: async (queue, signal) => {",
      "      const worker = await app.handlers.run((container) => container.get(QueueWorkerService));",
      "      await worker.work(queue, { signal });",
      "    },",
      "  });",
      "",
    ].join("\n"),
  };
}
