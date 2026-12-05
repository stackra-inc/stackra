/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreQueues`: a service with a job action gets one Pub/Sub topic and subscription per
 *          queue, named after the member, registered as `queue.<name>` and running each delivery through the queue
 *          worker, with the runway's largest visibility timeout as its ack deadline (STA-2050), and starting the
 *          in-process worker over the same queues; no file for a package, an app or a service without jobs.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decisions 3 and 6); ADR 0266 (decision 4.3); STA-2050.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreQueues } from "#core/functions/emit-encore-queues.function";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

describe("emitEncoreQueues", () => {
  it("emits a topic and a subscription per queue, registered for the broker publisher", () => {
    const file = emitEncoreQueues(BILLING_IR, buildManifest(BILLING_IR).manifest);
    expect(file?.path).toBe("stackra-encore/billing/queues.ts");
    const content = file?.content ?? "";
    expect(content).toContain(
      'import { Publisher, Subscription, Topic } from "encore.dev/pubsub";',
    );
    expect(content).toContain(
      'export const queueDefault = new Topic<BrokerMessage>("billing-queue-default", {',
    );
    expect(content).toContain(
      'export const queueDefaultSubscription = new Subscription(queueDefault, "billing-queue-default", {',
    );
    expect(content).toContain(
      "      await container.get(QueueWorkerService).process(jobOf(message));",
    );
    // Encore's parser refuses a bare topic as a value ("invalid topic usage"): it goes as a publisher ref
    expect(content).toContain(
      '  { name: "queue.default", topic: queueDefault.ref<Publisher<BrokerMessage>>() },',
    );
    expect(content).not.toMatch(/topic: \w+ \}/);
    // only a process that hosts the member registers its queue topics (STA-3273)
    expect(content).toContain("if (app.hosted !== false)\n  registerBrokerTopics([");
    // Encore cannot resolve a type through a package's dist: the topic's message type is the local declaration
    expect(content).toContain('import type { BrokerMessage } from "./broker-message";');
    expect(content).toContain('import type { QueuedJob } from "@stackra/queue/contracts";');
    // The self-hosted worker over the same queues, a no-op unless STACKRA_QUEUE_WORKER=in-process
    expect(content).toContain(
      'import { registerBrokerTopics, startInProcessQueueWorker } from "@stackra/queue";',
    );
    expect(content).toContain('  queues: ["default"],');
    expect(content).toContain("      await worker.work(queue, { signal });");
    expect(content).toContain("if (app.hosted !== false)");
  });

  it("names a queue's topic and subscription as the manifest locks or adopts them (STA-2933)", () => {
    const ir = {
      ...BILLING_IR,
      encore: {
        topics: { "queue.default": "finance-jobs" },
        subscriptions: { "queue.default": "finance-jobs-worker" },
      },
    };
    const content = emitEncoreQueues(ir, buildManifest(ir).manifest)?.content ?? "";
    expect(content).toContain('new Topic<BrokerMessage>("finance-jobs", {');
    expect(content).toContain('new Subscription(queueDefault, "finance-jobs-worker", {');
  });

  it("sets each subscription's ack deadline from the runway's largest visibility timeout (STA-2050)", () => {
    const ir = {
      ...BILLING_IR,
      queueSettings: {
        dev: { default: { visibilityTimeoutSeconds: 30 } },
        production: { default: { visibilityTimeoutSeconds: 300, dlq: true } },
      },
    };
    const content = emitEncoreQueues(ir, buildManifest(ir).manifest)?.content ?? "";
    expect(content).toContain(
      [
        "      await container.get(QueueWorkerService).process(jobOf(message));",
        "    }),",
        '  ackDeadline: "300s",',
        "});",
      ].join("\n"),
    );
    // No runway setting: Encore's default ack deadline applies
    expect(emitEncoreQueues(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content).not.toContain(
      "ackDeadline",
    );
  });

  it("writes nothing for a package, an app or a service without jobs", () => {
    expect(
      emitEncoreQueues(LOYALTY_KIT_IR, buildManifest(LOYALTY_KIT_IR).manifest),
    ).toBeUndefined();
    expect(emitEncoreQueues(WEB_APP_IR, buildManifest(WEB_APP_IR).manifest)).toBeUndefined();
    const quiet = {
      ...BILLING_IR,
      classes: BILLING_IR.classes.filter((item) => item.kind !== "action"),
    };
    expect(emitEncoreQueues(quiet, buildManifest(quiet).manifest)).toBeUndefined();
  });
});
