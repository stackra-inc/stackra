/**
 * Stackra file contract:
 * Purpose: unit tests of `workerQueuesOf` and its two helpers: a service gets one consumed job queue per job queue,
 *          named as the engine names its topic (an adopted name included) with its binding from runway's broker
 *          settings, and one event queue per integration topic it publishes (not consumed unless it subscribes) or
 *          subscribes (named by its publisher, consumed); settings that differ between Workers environments, two topics
 *          sharing a binding, and a name Queues cannot take are refused; a package gets none. `workerQueueBindingOf`
 *          gives every row of the shared fixture `queues-binding-cases.tsv` (the one @stackra/queue's `queuesBindingOf`
 *          is tested against), and `cloudflareQueueNameOf` folds a name into Queues' alphabet.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them. The fixture is read from
 *           @stackra/queue's test folder by path (gen does not depend on that package), as plain text.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); STA-2933.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import { cloudflareQueueNameOf } from "#core/functions/cloudflare-queue-name-of.function";
import { workerQueueBindingOf } from "#core/functions/worker-queue-binding-of.function";
import { workerQueuesOf } from "#core/functions/worker-queues-of.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerTargetIR } from "#core/types/worker-target-ir.type";

/** The shared binding fixture's rows: topic, settings and the expected binding. */
const CASES = readFileSync(
  new URL(
    "../../../../../../runtime/queue/src/core/functions/__tests__/queues-binding-cases.tsv",
    import.meta.url,
  ),
  "utf8",
)
  .split("\n")
  .filter((line) => line.trim() !== "" && !line.startsWith("#"))
  .slice(1)
  .map((line) => {
    const [topic = "", bindingPrefix = "", overrides = "-", binding = ""] = line.split("\t");
    const bindings = Object.fromEntries(
      overrides === "-"
        ? []
        : overrides.split(",").map((pair) => pair.split("=") as [string, string]),
    );
    return { topic, settings: { bindingPrefix, bindings }, binding };
  });

/** A relay listener, which subscribes the service to its own and its siblings' integration topics. */
const RELAY: DeclaredClass = {
  kind: "listener",
  name: "FanOutListener",
  module: "orders",
  file: "src/modules/orders/listeners/fan-out.listener.ts",
  importPath: "#modules/orders/listeners/fan-out.listener",
  options: {},
  deps: [],
  facets: [],
  methods: ["handle"],
  handle: { relay: true },
  refusals: [],
  statics: {},
  traits: [],
};

/** The Workers target of a service sent to Workers in `environments`. */
function workersOf(environments: readonly string[]): WorkerTargetIR {
  return {
    environments,
    cronMode: "tick",
    secretsStore: {},
    version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
    probes: { health: "/healthz", ready: "/readyz" },
  };
}

/** The queues of `ir` over the manifest built from it. */
function queuesOf(ir: MemberIR) {
  return workerQueuesOf(ir, buildManifest(ir).manifest);
}

describe("workerQueueBindingOf", () => {
  it("reads a non-empty shared fixture", () => {
    expect(CASES.length).toBeGreaterThan(5);
  });

  it.each(CASES)("names $topic $binding, as the runtime does", ({ topic, settings, binding }) => {
    expect(workerQueueBindingOf(topic, settings)).toBe(binding);
  });

  it("refuses a topic with no letter or digit", () => {
    expect(() => workerQueueBindingOf("-.-", { bindingPrefix: "QUEUE_", bindings: {} })).toThrow(
      RangeError,
    );
  });
});

describe("cloudflareQueueNameOf", () => {
  it("folds a name into lower case letters, digits and dashes", () => {
    expect(cloudflareQueueNameOf("billing-queue-default")).toBe("billing-queue-default");
    expect(cloudflareQueueNameOf("Finance_Jobs")).toBe("finance-jobs");
  });

  it("refuses an empty or over-long name", () => {
    expect(() => cloudflareQueueNameOf("__")).toThrow(RangeError);
    expect(() => cloudflareQueueNameOf("q".repeat(64))).toThrow(/defineService/);
  });
});

describe("workerQueuesOf", () => {
  it("gives a consumed job queue per job queue, named as the engine names its topic", () => {
    expect(queuesOf({ ...BILLING_IR, workers: workersOf(["production"]) })).toEqual([
      {
        name: "billing-queue-default",
        binding: "QUEUE_QUEUE_DEFAULT",
        consume: true,
        carries: "jobs",
      },
      {
        name: "billing-event-billing-invoice-issued-v2",
        binding: "QUEUE_BILLING_INVOICE_ISSUED_V2",
        consume: false,
        carries: "events",
      },
    ]);
  });

  it("takes an adopted topic name and runway's binding settings", () => {
    const ir: MemberIR = {
      ...BILLING_IR,
      encore: { topics: { "queue.default": "finance-jobs" } },
      workers: workersOf(["staging", "production"]),
      runwayConfig: {
        staging: {
          "queue.broker": {
            cloudflareQueues: { bindingPrefix: "Q_", bindings: { "queue.default": "JOBS" } },
          },
        },
        production: {
          "queue.broker": {
            cloudflareQueues: { bindingPrefix: "Q_", bindings: { "queue.default": "JOBS" } },
          },
        },
      },
    };
    const [jobs, events] = queuesOf(ir);
    expect(jobs).toEqual({ name: "finance-jobs", binding: "JOBS", consume: true, carries: "jobs" });
    expect(events?.binding).toBe("Q_BILLING_INVOICE_ISSUED_V2");
  });

  it("consumes the topics the service subscribes, each named by its publisher", () => {
    const ir: MemberIR = {
      ...COMMERCE_IR,
      classes: [...COMMERCE_IR.classes, RELAY],
      publishers: [
        { member: "billing", folder: "billing", manifest: buildManifest(BILLING_IR).manifest },
      ],
      workers: workersOf(["production"]),
    };
    const events = queuesOf(ir).filter((queue) => queue.carries === "events");
    expect(events).toEqual([
      {
        name: "billing-event-billing-invoice-issued-v2",
        binding: "QUEUE_BILLING_INVOICE_ISSUED_V2",
        consume: true,
        carries: "events",
      },
      {
        name: "commerce-event-orders-order-paid-v1",
        binding: "QUEUE_ORDERS_ORDER_PAID_V1",
        consume: true,
        carries: "events",
      },
    ]);
  });

  it("refuses binding settings that differ between Workers environments", () => {
    const ir: MemberIR = {
      ...BILLING_IR,
      workers: workersOf(["staging", "production"]),
      runwayConfig: {
        staging: { "queue.broker": { cloudflareQueues: { bindingPrefix: "Q_" } } },
        production: {},
      },
    };
    expect(() => queuesOf(ir)).toThrow(/differently across staging, production/);
  });

  it("refuses two topics sharing one binding", () => {
    const ir: MemberIR = {
      ...BILLING_IR,
      runwayConfig: {
        production: {
          "queue.broker": {
            cloudflareQueues: {
              bindingPrefix: "QUEUE_",
              bindings: { "queue.default": "SHARED", "billing.invoice.issued.v2": "SHARED" },
            },
          },
        },
      },
    };
    expect(() => queuesOf(ir)).toThrow(/share the binding "SHARED"/);
  });

  it("gives a package none", () => {
    expect(queuesOf(LOYALTY_KIT_IR)).toEqual([]);
  });
});
