/**
 * Stackra file contract:
 * Purpose: unit tests of `createWorkerService`: the version route and the version header on every answer; the probes
 *          (liveness once booted, readiness over every bound `HealthIndicator`); routed calls through
 *          `answerWorkerCall`, 404 `not_found` and 405 `method_not_allowed` with `Allow`, an `OPTIONS` preflight; one
 *          boot per isolate, a failed boot answered 500 `internal` and retried; the Secrets Store refs read before
 *          boot; the environment read fail-closed (a deployed Worker refuses `dev`, a local tool may declare a
 *          developer machine) and settled for `runningEnvironment`; Runway's values of the running environment; the
 *          invocation scopes outermost first, readiness inside them; the buffering telemetry (the error reporter and
 *          the `Logger`) flushed through `waitUntil` after every invocation; the trace carrier filled by the guards;
 *          the upgrade hook after the guards (a refused guard is the generic 401) and falling through to the routes;
 *          `queue` handing a batch to its handler, retrying it on a throw or an unknown queue; `scheduled` running its
 *          handler, dropping an unknown expression with `noRetry` and rethrowing a handler's throw after reporting it;
 *          the correlation id from `cf-ray`; the one correlation id (STA-3949): echoed in `x-request-id` on every
 *          answer, handed to a route as its `callId` and laid in the telemetry context, and a batch run under the id
 *          its messages share (a minted one when they do not); a firing run under a fresh `run_` id (STA-3951).
 * Boundary: test only; in-memory bindings and a hand-written wiring stand in for gen's Workers wiring.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 2 and 4); ADR 0140; ADR 0296; STA-2844.
 */
import { Config } from "@stackra/config";
import { Driver, Module } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import {
  currentTelemetryContext,
  HealthIndicator,
  HealthStatus,
  Logger,
  Tracer,
} from "@stackra/contracts";
import type { HealthReport, TraceAttributes, TraceCarrier, TraceSpan } from "@stackra/contracts";
import { UnauthenticatedError } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { registerSchemas, Schema } from "@stackra/validation";
import { vi } from "vitest";
import { z } from "zod";

import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { VisitorConfig } from "#config/visitor.config";
import { RequestGuard } from "#server/bases/request-guard.base";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { runningEnvironment } from "#server/functions/running-environment.function";
import { WorkerHandlerMissingError } from "#worker/errors/worker-handler-missing.error";
import { createWorkerService } from "#worker/functions/create-worker-service.function";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";

/** Keeps what was reported, across the isolates a test builds. */
class RecordingReporterDriver extends Driver(ErrorReporter) {
  static readonly errors: unknown[] = [];

  report(error: unknown): void {
    RecordingReporterDriver.errors.push(error);
  }
}

/** A readiness indicator whose status a test sets. */
class DatabaseIndicator extends HealthIndicator {
  static status: HealthStatus = HealthStatus.Up;

  readonly name = "database";

  check(): Promise<HealthReport> {
    return Promise.resolve({ status: DatabaseIndicator.status });
  }
}

/** A guard that refuses a request carrying `x-refuse`, and counts its checks. */
class TestGuard extends RequestGuard {
  static checks = 0;

  check(request: Request): void {
    TestGuard.checks += 1;
    if (request.headers.has("x-refuse")) throw UnauthenticatedError.create();
  }
}

/** A tracer that records the carriers it continued. */
class RecordingTracerDriver extends Driver(Tracer) {
  static readonly carriers: TraceCarrier[] = [];

  span<T>(
    _name: string,
    _attributes: TraceAttributes,
    work: (span: TraceSpan) => Promise<T>,
  ): Promise<T> {
    return work({ set: () => undefined, fail: () => undefined });
  }

  continueTrace<T>(carrier: TraceCarrier, work: () => Promise<T>): Promise<T> {
    RecordingTracerDriver.carriers.push(carrier);
    return work();
  }

  traceparent(): string | undefined {
    return undefined;
  }
}

/** A config whose one field Runway's values set per environment. */
class GreetingOptions extends Schema {
  word = "hello";
}

registerSchemas([[GreetingOptions, z.object({ word: z.string() })]]);

class GreetingConfig extends Config({ schema: GreetingOptions }) {}

class NotesModule extends Module({}) {}

/** The wiring of a small service: configs, a guard, an indicator, a reporter. */
function wiringOf(extra: Partial<Wiring> = {}): Wiring {
  return {
    member: "notes",
    root: NotesModule,
    modules: { notes: { exports: [], dependsOn: [], type: NotesModule } },
    bindings: [
      { module: "notes", kind: "service", provide: TestGuard },
      { module: "notes", kind: "service", provide: DatabaseIndicator },
    ],
    config: [
      { key: "app.cors", provide: CorsConfig },
      { key: "app.http", provide: HttpConfig },
      { key: "app.visitor", provide: VisitorConfig },
      { key: "greeting", provide: GreetingConfig },
    ],
    drivers: [
      {
        port: ErrorReporter,
        candidates: { memory: () => Promise.resolve(RecordingReporterDriver) },
      },
    ],
    ...extra,
  };
}

const ctx: WorkerExecutionContext = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
  props: {},
};

/** The bindings of a staging Worker with its version metadata. */
const ENV = { STACKRA_ENVIRONMENT: "staging", CF_VERSION_METADATA: { id: "ver-7" } };

/** An anonymous GET route answering `{ ok: true }`, and a POST one. */
const ROUTES: WorkerRoute[] = [
  {
    method: "GET",
    path: "/notes/:noteId",
    anonymous: true,
    execute: (_container, input) => Promise.resolve({ ok: true, input }),
  },
  {
    method: "POST",
    path: "/notes",
    anonymous: true,
    execute: () => Promise.resolve({ created: true }),
  },
];

/** A batch whose ack and retry are spies. */
function batchOf(queue: string): WorkerMessageBatch {
  return { queue, messages: [], ackAll: vi.fn(), retryAll: vi.fn() };
}

/** A queue message carrying `body`, its ack and retry spies. */
function message(body: unknown): WorkerMessageBatch["messages"][number] {
  return { id: "m", timestamp: new Date(0), body, attempts: 1, ack: vi.fn(), retry: vi.fn() };
}

/** An integration event message whose envelope names `correlationId`. */
function event(correlationId: string): WorkerMessageBatch["messages"][number] {
  return message({ id: "evt", body: { id: "evt_1", meta: { correlationId } } });
}

/** A firing of `cron` whose `noRetry` is a spy. */
function firing(cron: string): WorkerScheduledController {
  return { cron, scheduledTime: Date.UTC(2026, 11, 6, 12, 0), noRetry: vi.fn() };
}

describe("createWorkerService", () => {
  beforeEach(() => {
    RecordingReporterDriver.errors.length = 0;
    RecordingTracerDriver.carriers.length = 0;
    DatabaseIndicator.status = HealthStatus.Up;
    TestGuard.checks = 0;
  });

  afterEach(() => {
    PLATFORM_ENVIRONMENT_HOST.current = undefined;
    PLATFORM_ENVIRONMENT_HOST.settled = undefined;
    vi.restoreAllMocks();
  });

  it("answers the version route and stamps the version header on every answer", async () => {
    const service = createWorkerService(wiringOf(), { routes: ROUTES });
    const version = await service.fetch(new Request("https://api.test/-/version"), ENV, ctx);
    expect(await version.json()).toEqual({ version: "ver-7" });
    expect(version.headers.get("x-stackra-version")).toBe("ver-7");
    const routed = await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx);
    expect(routed.headers.get("x-stackra-version")).toBe("ver-7");
    const missing = await service.fetch(new Request("https://api.test/nope"), ENV, ctx);
    expect(missing.headers.get("x-stackra-version")).toBe("ver-7");
  });

  it("answers the probes at the configured paths, readiness over the bound indicators", async () => {
    const service = createWorkerService(wiringOf(), {
      routes: ROUTES,
      probes: { health: "/-/live", ready: "/-/ready" },
    });
    const live = await service.fetch(new Request("https://api.test/-/live"), ENV, ctx);
    expect(live.status).toBe(200);
    expect(await live.json()).toEqual({ status: "up" });
    expect(live.headers.get("cache-control")).toBe("no-store");
    DatabaseIndicator.status = HealthStatus.Down;
    const ready = await service.fetch(new Request("https://api.test/-/ready"), ENV, ctx);
    expect(ready.status).toBe(503);
    // The public body is bare (STA-3274); the down names go to the reporter as a NotReadyError.
    expect(await ready.json()).toEqual({ status: "not_ready" });
  });

  it("serves a route through the guards and answers 404 and 405 with the envelope", async () => {
    const service = createWorkerService(wiringOf(), { routes: ROUTES });
    const ok = await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, input: { noteId: "n_1" } });
    expect(TestGuard.checks).toBe(1);

    const missing = await service.fetch(
      new Request("https://api.test/nothing", { headers: { "cf-ray": "8f1e2d3c4b5a6978-AMS" } }),
      ENV,
      ctx,
    );
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      code: "not_found",
      category: "not_found",
      retryable: false,
      correlationId: "8f1e2d3c4b5a6978-AMS",
    });

    const wrong = await service.fetch(
      new Request("https://api.test/notes", { method: "DELETE" }),
      ENV,
      ctx,
    );
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("allow")).toBe("POST");
    expect(((await wrong.json()) as { code: string }).code).toBe("method_not_allowed");
  });

  it("answers an OPTIONS preflight on a served path with 204", async () => {
    const service = createWorkerService(wiringOf(), { routes: ROUTES });
    const preflight = await service.fetch(
      new Request("https://api.test/notes", {
        method: "OPTIONS",
        headers: { origin: "https://app.test", "access-control-request-method": "POST" },
      }),
      ENV,
      ctx,
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("vary")).toContain("Origin");
  });

  it("boots once per isolate and retries a failed boot on the next invocation", async () => {
    const boot = vi
      .fn<(container: Container) => Promise<void>>()
      .mockRejectedValueOnce(new Error("first boot fails"))
      .mockResolvedValue(undefined);
    const service = createWorkerService(wiringOf(), { routes: ROUTES, boot });
    const failed = await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx);
    expect(failed.status).toBe(500);
    expect(((await failed.json()) as { code: string }).code).toBe("internal");
    for (let index = 0; index < 3; index += 1)
      expect(
        (await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx)).status,
      ).toBe(200);
    expect(boot).toHaveBeenCalledTimes(2);
  });

  it("reads the Secrets Store refs before boot and fails the boot when one is missing", async () => {
    const seen: string[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: ROUTES,
      secrets: [{ name: "STACKRA_VISITOR_SIGNING_KEY", binding: "VISITOR_KEY" }],
      boot: (container) => {
        seen.push(container.get(VisitorConfig).signingKey);
        return Promise.resolve();
      },
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const missing = await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx);
    expect(missing.status).toBe(500);
    const bound = { ...ENV, VISITOR_KEY: { get: () => Promise.resolve("visitor-key-0123456789") } };
    expect(
      (await service.fetch(new Request("https://api.test/notes/n_1"), bound, ctx)).status,
    ).toBe(200);
    expect(seen).toEqual(["visitor-key-0123456789"]);
  });

  it("refuses dev on a deployed Worker and lets a local tool declare a developer machine", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const deployed = createWorkerService(wiringOf(), { routes: ROUTES });
    const refused = await deployed.fetch(
      new Request("https://api.test/notes/n_1"),
      { STACKRA_ENVIRONMENT: "dev" },
      ctx,
    );
    expect(refused.status).toBe(500);

    const unset = createWorkerService(wiringOf(), { routes: ROUTES });
    await unset.fetch(new Request("https://api.test/notes/n_1"), {}, ctx);
    expect(runningEnvironment()).toBe("staging");

    const harness = createWorkerService(wiringOf(), { routes: ROUTES });
    const ok = await harness.fetch(
      new Request("https://api.test/notes/n_1"),
      { STACKRA_ENVIRONMENT: "test", STACKRA_WORKER_PLATFORM: "test" },
      ctx,
    );
    expect(ok.status).toBe(200);
    expect(runningEnvironment()).toBe("test");
  });

  it("applies Runway's values of the running environment only", async () => {
    const words: string[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: ROUTES,
      environment: "production",
      runway: {
        production: { greeting: { word: "ahlan" } },
        staging: { greeting: { word: "hi" } },
      },
      boot: (container) => {
        words.push(container.get(GreetingConfig).word);
        return Promise.resolve();
      },
    });
    await service.fetch(new Request("https://api.test/notes/n_1"), ENV, ctx);
    expect(words).toEqual(["ahlan"]);
  });

  it("runs the invocation scopes around the work, outermost first", async () => {
    const order: string[] = [];
    const scope =
      (name: string) =>
      async <T>(work: () => Promise<T>): Promise<T> => {
        order.push(`open ${name}`);
        try {
          return await work();
        } finally {
          order.push(`close ${name}`);
        }
      };
    const service = createWorkerService(wiringOf(), {
      routes: [
        {
          method: "GET",
          path: "/work",
          anonymous: true,
          execute: () => {
            order.push("work");
            return Promise.resolve(null);
          },
        },
      ],
      scopes: [scope("outer"), scope("inner")],
    });
    await service.fetch(new Request("https://api.test/work"), ENV, ctx);
    expect(order).toEqual(["open outer", "open inner", "work", "close inner", "close outer"]);
  });

  it("runs readiness inside the invocation scopes and liveness outside them", async () => {
    const order: string[] = [];
    const scope = async <T>(work: () => Promise<T>): Promise<T> => {
      order.push("open");
      try {
        return await work();
      } finally {
        order.push("close");
      }
    };
    const service = createWorkerService(wiringOf(), { routes: ROUTES, scopes: [scope] });
    expect((await service.fetch(new Request("https://api.test/healthz"), ENV, ctx)).status).toBe(
      200,
    );
    expect(order).toEqual([]);
    expect((await service.fetch(new Request("https://api.test/readyz"), ENV, ctx)).status).toBe(
      200,
    );
    expect(order).toEqual(["open", "close"]);
  });

  it("flushes the buffering telemetry through waitUntil after every invocation", async () => {
    const flushed: string[] = [];
    class FlushingReporterDriver extends Driver(ErrorReporter) {
      report(): void {
        // this test reads the flushes only
      }

      flush(): Promise<void> {
        flushed.push("reporter");
        return Promise.resolve();
      }
    }
    const waited: Promise<unknown>[] = [];
    const tracked: WorkerExecutionContext = {
      ...ctx,
      waitUntil: (promise) => waited.push(promise),
    };
    const service = createWorkerService(
      wiringOf({
        drivers: [
          {
            port: ErrorReporter,
            candidates: { memory: () => Promise.resolve(FlushingReporterDriver) },
          },
        ],
      }),
      { routes: ROUTES, queues: { "notes-jobs": () => Promise.resolve() } },
    );
    await service.fetch(new Request("https://api.test/notes/n_1"), ENV, tracked);
    await service.queue(batchOf("notes-jobs"), ENV, tracked);
    await Promise.all(waited);
    expect(waited).toHaveLength(2);
    expect(flushed).toEqual(["reporter", "reporter"]);
  });

  it("flushes a buffering Logger after every invocation, so log lines leave with the call", async () => {
    const flushed: string[] = [];
    // A logger over a buffering reporter, as the channel logger over the OTLP log reporter is.
    class BufferingLoggerDriver extends Driver(Logger) {
      debug(): void {
        // this test reads the flushes only
      }

      info(): void {
        // this test reads the flushes only
      }

      warn(): void {
        // this test reads the flushes only
      }

      error(): void {
        // this test reads the flushes only
      }

      flush(): Promise<void> {
        flushed.push("logger");
        return Promise.resolve();
      }
    }
    const waited: Promise<unknown>[] = [];
    const tracked: WorkerExecutionContext = {
      ...ctx,
      waitUntil: (promise) => waited.push(promise),
    };
    const service = createWorkerService(
      wiringOf({
        drivers: [
          {
            port: ErrorReporter,
            candidates: { memory: () => Promise.resolve(RecordingReporterDriver) },
          },
          { port: Logger, candidates: { memory: () => Promise.resolve(BufferingLoggerDriver) } },
        ],
      }),
      { routes: ROUTES },
    );
    await service.fetch(new Request("https://api.test/notes/n_1"), ENV, tracked);
    await Promise.all(waited);
    expect(flushed).toEqual(["logger"]);
  });

  it("continues the caller's trace with the carrier the guards fill", async () => {
    const service = createWorkerService(
      wiringOf({
        drivers: [
          {
            port: ErrorReporter,
            candidates: { memory: () => Promise.resolve(RecordingReporterDriver) },
          },
          { port: Tracer, candidates: { memory: () => Promise.resolve(RecordingTracerDriver) } },
        ],
      }),
      { routes: ROUTES },
    );
    const traceparent = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01";
    await service.fetch(
      new Request("https://api.test/notes/n_1", { headers: { traceparent } }),
      ENV,
      ctx,
    );
    expect(RecordingTracerDriver.carriers).toEqual([{ traceparent }]);
  });

  it("runs the guards before the upgrade hook and falls through to the routes on undefined", async () => {
    const upgrade = vi.fn(() => Promise.resolve<Response | undefined>(undefined));
    const service = createWorkerService(wiringOf(), { routes: ROUTES, upgrade });
    const refused = await service.fetch(
      new Request("https://api.test/realtime", {
        headers: { upgrade: "websocket", "x-refuse": "1" },
      }),
      ENV,
      ctx,
    );
    expect(refused.status).toBe(401);
    expect(await refused.json()).toEqual({
      code: "request_refused",
      category: "unauthenticated",
      retryable: false,
    });
    expect(upgrade).not.toHaveBeenCalled();
    const passed = await service.fetch(
      new Request("https://api.test/notes/n_1", { headers: { upgrade: "websocket" } }),
      ENV,
      ctx,
    );
    expect(upgrade).toHaveBeenCalledTimes(1);
    expect(passed.status).toBe(200);
    // the guards ran before the hook; the routed call that followed did not run them on the same request again
    expect(TestGuard.checks).toBe(2);
  });

  it("hands a batch to its queue's handler and retries it on a throw or an unknown queue", async () => {
    const handled: string[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: [],
      queues: {
        "notes-jobs": (batch) => {
          handled.push(batch.queue);
          return Promise.resolve();
        },
        "notes-broken": () => Promise.reject(new Error("handler failed")),
      },
    });
    const ok = batchOf("notes-jobs");
    await service.queue(ok, ENV, ctx);
    expect(handled).toEqual(["notes-jobs"]);
    expect(ok.retryAll).not.toHaveBeenCalled();

    const broken = batchOf("notes-broken");
    await service.queue(broken, ENV, ctx);
    expect(broken.retryAll).toHaveBeenCalledTimes(1);

    const unknown = batchOf("nobody-consumes");
    await service.queue(unknown, ENV, ctx);
    expect(unknown.retryAll).toHaveBeenCalledTimes(1);
    expect(RecordingReporterDriver.errors).toEqual([
      expect.objectContaining({ message: "handler failed" }),
      expect.any(WorkerHandlerMissingError),
    ]);
  });

  it("finds a queue's handler under the per-environment prefix Runway deploys it with", async () => {
    const handled: string[] = [];
    const record = (name: string) => () => {
      handled.push(name);
      return Promise.resolve();
    };
    const service = createWorkerService(wiringOf(), {
      routes: [],
      queues: { jobs: record("jobs"), "notes-jobs": record("notes-jobs") },
    });
    // The longest name after a valid prefix wins; a name that is only a suffix of a word is not a match.
    await service.queue(batchOf("staging-notes-jobs"), ENV, ctx);
    await service.queue(batchOf("production-jobs"), ENV, ctx);
    const glued = batchOf("stagingjobs");
    await service.queue(glued, ENV, ctx);
    expect(handled).toEqual(["notes-jobs", "jobs"]);
    expect(glued.retryAll).toHaveBeenCalledTimes(1);
  });

  it("runs a firing's handler, drops an unknown expression and rethrows a handler's throw", async () => {
    const fired: number[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: [],
      crons: {
        "* * * * *": (controller) => {
          fired.push(controller.scheduledTime);
          return Promise.resolve();
        },
        "0 3 * * *": () => Promise.reject(new Error("tick failed")),
      },
    });
    await service.scheduled(firing("* * * * *"), ENV, ctx);
    expect(fired).toEqual([Date.UTC(2026, 11, 6, 12, 0)]);

    const unknown = firing("*/7 * * * *");
    await service.scheduled(unknown, ENV, ctx);
    expect(unknown.noRetry).toHaveBeenCalledTimes(1);

    await expect(service.scheduled(firing("0 3 * * *"), ENV, ctx)).rejects.toThrow("tick failed");
    expect(RecordingReporterDriver.errors).toEqual([
      expect.any(WorkerHandlerMissingError),
      expect.objectContaining({ message: "tick failed" }),
    ]);
  });

  it("echoes the request's one correlation id, hands it to the route as callId and lays it in the context", async () => {
    const seen: { callId: string; context: string | undefined }[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: [
        {
          method: "GET",
          path: "/ids",
          anonymous: true,
          execute: (_container, _input, _actor, _request, _call, callId) => {
            seen.push({ callId, context: currentTelemetryContext().correlationId });
            return Promise.resolve({ ok: true });
          },
        },
      ],
    });
    const given = await service.fetch(
      new Request("https://api.test/ids", { headers: { "x-request-id": "req_from_gateway" } }),
      ENV,
      ctx,
    );
    expect(given.headers.get("x-request-id")).toBe("req_from_gateway");
    expect(seen).toEqual([{ callId: "req_from_gateway", context: "req_from_gateway" }]);
    const missing = await service.fetch(
      new Request("https://api.test/nothing", { headers: { "cf-ray": "8f1e2d3c4b5a6978-AMS" } }),
      ENV,
      ctx,
    );
    expect(missing.headers.get("x-request-id")).toBe("8f1e2d3c4b5a6978-AMS");
  });

  it("runs a batch under the correlation id its messages share, and mints one when they differ", async () => {
    const ids: (string | undefined)[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: [],
      queues: {
        "notes-events": (_batch, _container, invocation) => {
          ids.push(invocation.correlationId, currentTelemetryContext().correlationId);
          return Promise.resolve();
        },
      },
    });
    const shared: WorkerMessageBatch = {
      ...batchOf("notes-events"),
      messages: [event("req_one"), message({ causedBy: "req_one" })],
    };
    await service.queue(shared, ENV, ctx);
    expect(ids).toEqual(["req_one", "req_one"]);
    const mixed: WorkerMessageBatch = {
      ...batchOf("notes-events"),
      messages: [event("req_one"), event("req_two")],
    };
    await service.queue(mixed, ENV, ctx);
    expect(ids[2]).toMatch(/^req_[0-9a-z]{26}$/);
    expect(ids[3]).toBe(ids[2]);
  });

  it("runs a firing under a fresh run id, which the work it does carries on", async () => {
    const ids: (string | undefined)[] = [];
    const service = createWorkerService(wiringOf(), {
      routes: [],
      crons: {
        "* * * * *": (_controller, _container, invocation) => {
          ids.push(invocation.correlationId, currentTelemetryContext().correlationId);
          return Promise.resolve();
        },
      },
    });
    await service.scheduled(firing("* * * * *"), ENV, ctx);
    expect(ids[0]).toMatch(/^run_[0-9a-z]{26}$/);
    expect(ids[1]).toBe(ids[0]);
  });
});
