/**
 * Stackra file contract:
 * Purpose: the report-once guard (STA-3953, ADR 0232 amendment of 2026-12-09): for each boundary path of an app, one
 *          thrown error reaches the `ErrorReporter` exactly once, however many layers catch it.
 *          - HTTP on Workers: a route's unexpected error, answered 500 by `answerWorkerCall`'s `answerFailure` and seen
 *            again by the service's `fetch`, is one report; through a one-Worker bundle (`createWorkerBundle`) too,
 *            and the bundle's own fallback reporter writes nothing.
 *          - HTTP on Encore: the generated adapter's shape (`handlers.run` around `handle`, `answerFailure` inside and
 *            around it) is one report for a failure inside the call and one for a failure around it.
 *          - A cron run or a topic subscription on Encore (`handlers.run` with no answer of its own) is one report.
 *          - A queue consumer on Workers: a handler's throw is one report, and a failure the consumer reported before
 *            rethrowing it (a job's attempt) is not reported again by `queue`.
 *          - A cron firing on Workers: each failed step a dispatcher reported and threw marked (one error or an
 *            `AggregateError` of them) is one report each, and `scheduled` adds none; a raw throw is one report.
 *          The relay, the Workers queue consumers and the cron dispatcher prove their own side in their packages'
 *          tests (`outbox-relay.service`, `consume-job-batch`, `consume-event-batch`, `dispatch-scheduled`).
 * Boundary: test only; in-memory bindings and hand-written wirings stand in for gen's; a recording reporter counts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (decision 8; amendment of 2026-12-09: report once); ADR 0542.
 */
import { Driver, Module } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import { reportOnce } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { VisitorConfig } from "#config/visitor.config";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { answerFailure } from "#server/functions/answer-failure.function";
import { createApp } from "#server/functions/create-app.function";
import { createWorkerBundle } from "#worker/functions/create-worker-bundle.function";
import { createWorkerService } from "#worker/functions/create-worker-service.function";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";

/** Counts every report, across the isolates and apps a test builds. */
class CountingReporterDriver extends Driver(ErrorReporter) {
  static readonly errors: unknown[] = [];

  report(error: unknown): void {
    CountingReporterDriver.errors.push(error);
  }
}

class NotesModule extends Module({}) {}

/** A small service's wiring whose reporter counts. */
const WIRING: Wiring = {
  member: "notes",
  root: NotesModule,
  modules: { notes: { exports: [], dependsOn: [], type: NotesModule } },
  config: [
    { key: "app.cors", provide: CorsConfig },
    { key: "app.http", provide: HttpConfig },
    { key: "app.visitor", provide: VisitorConfig },
  ],
  drivers: [
    {
      port: ErrorReporter,
      candidates: { memory: () => Promise.resolve(CountingReporterDriver) },
    },
  ],
};

const ctx: WorkerExecutionContext = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
  props: {},
};

const ENV = { STACKRA_ENVIRONMENT: "staging" };

/** The error a route, a handler or a step throws in each case. */
const failure = (): Error => new Error("the database went away");

/** An anonymous route whose call throws `error`. */
function failingRoute(error: Error): WorkerRoute {
  return { method: "GET", path: "/notes", anonymous: true, execute: () => Promise.reject(error) };
}

/** An empty batch of `queue`. */
function batchOf(queue: string): WorkerMessageBatch {
  return { queue, messages: [], ackAll: vi.fn(), retryAll: vi.fn() };
}

/** A firing of `cron`. */
function firing(cron: string): WorkerScheduledController {
  return { cron, scheduledTime: Date.UTC(2026, 11, 9, 12, 0), noRetry: vi.fn() };
}

/** How many times `error` was reported. */
function reportsOf(error: unknown): number {
  return CountingReporterDriver.errors.filter((reported) => reported === error).length;
}

const realFetch = globalThis.fetch;

describe("report once across every boundary (STA-3953)", () => {
  beforeEach(() => {
    CountingReporterDriver.errors.length = 0;
  });

  afterEach(() => {
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
    PLATFORM_ENVIRONMENT_HOST.settled = undefined;
    globalThis.fetch = realFetch;
    vi.restoreAllMocks();
  });

  it("HTTP on Workers: a route's error is one report, alone and through a bundle", async () => {
    const error = failure();
    const service = createWorkerService(WIRING, { routes: [failingRoute(error)] });
    const answer = await service.fetch(new Request("https://api.test/notes"), ENV, ctx);
    expect(answer.status).toBe(500);
    expect(reportsOf(error)).toBe(1);

    const console = vi.spyOn(globalThis.console, "error").mockImplementation(() => undefined);
    const bundled = failure();
    const bundle = createWorkerBundle({
      members: [
        {
          name: "notes",
          service: createWorkerService(WIRING, { routes: [failingRoute(bundled)] }),
          mount: "/",
        },
      ],
    });
    const viaBundle = await bundle.fetch(new Request("https://app.test/notes"), ENV, ctx);
    expect(viaBundle.status).toBe(500);
    expect(reportsOf(bundled)).toBe(1);
    expect(console).not.toHaveBeenCalled();
  });

  it("HTTP on Encore: the generated adapter's shape is one report inside and around the call", async () => {
    const app = await createApp(NotesModule, { wiring: WIRING });
    const correlationId = "req_1";
    /** What gen's `answerHttp` does, with `handle` and the step around it able to throw. */
    const answerHttp = async (
      handle: () => Promise<Response>,
      around?: Error,
    ): Promise<Response> => {
      try {
        return await app.handlers.run(async () => {
          if (around !== undefined) throw around;
          try {
            return await handle();
          } catch (error) {
            return answerFailure(error, { correlationId, reporter: app.reporter });
          }
        });
      } catch (error) {
        return answerFailure(error, { correlationId, reporter: app.reporter });
      }
    };
    const inside = failure();
    expect((await answerHttp(() => Promise.reject(inside))).status).toBe(500);
    expect(reportsOf(inside)).toBe(1);
    const around = failure();
    expect((await answerHttp(() => Promise.resolve(new Response(null)), around)).status).toBe(500);
    expect(reportsOf(around)).toBe(1);
    await app.close();
  });

  it("a cron run or a subscription on Encore is one report", async () => {
    const app = await createApp(NotesModule, { wiring: WIRING });
    const cron = failure();
    await expect(app.handlers.run(() => Promise.reject(cron), { shed: false })).rejects.toBe(cron);
    const delivery = failure();
    await expect(app.handlers.run(() => Promise.reject(delivery))).rejects.toBe(delivery);
    expect([reportsOf(cron), reportsOf(delivery)]).toEqual([1, 1]);
    await app.close();
  });

  it("a queue consumer on Workers is one report, whether the handler reported or not", async () => {
    const thrown = failure();
    const reported = failure();
    const service = createWorkerService(WIRING, {
      routes: [],
      queues: {
        raw: () => Promise.reject(thrown),
        // a consumer that reports its job's failure and rethrows it (a store that failed around the attempt)
        consumer: (_batch, container: Container) => {
          reportOnce(container.get(ErrorReporter), reported);
          return Promise.reject(reported);
        },
      },
    });
    await service.queue(batchOf("raw"), ENV, ctx);
    await service.queue(batchOf("consumer"), ENV, ctx);
    expect([reportsOf(thrown), reportsOf(reported)]).toEqual([1, 1]);
  });

  it("a cron firing on Workers is one report per failed step, and one for a raw throw", async () => {
    const tick = failure();
    const fire = failure();
    const raw = failure();
    const service = createWorkerService(WIRING, {
      routes: [],
      crons: {
        // a dispatcher that reports each failed step, then throws them once all ran (dispatchScheduled's shape)
        "* * * * *": (_controller, container: Container) => {
          for (const step of [tick, fire]) reportOnce(container.get(ErrorReporter), step);
          return Promise.reject(new AggregateError([tick, fire], "2 steps failed"));
        },
        "0 3 * * *": () => Promise.reject(raw),
      },
    });
    await expect(service.scheduled(firing("* * * * *"), ENV, ctx)).rejects.toBeInstanceOf(
      AggregateError,
    );
    await expect(service.scheduled(firing("0 3 * * *"), ENV, ctx)).rejects.toBe(raw);
    expect([reportsOf(tick), reportsOf(fire), reportsOf(raw)]).toEqual([1, 1, 1]);
    expect(CountingReporterDriver.errors).toHaveLength(3);
  });
});
