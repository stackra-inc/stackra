/**
 * Stackra file contract:
 * Purpose: unit tests of the server `createApp`: the app carries the member key and the bound classes by kind, `run`
 *          gives each call a request container, `drain` waits for calls in flight and then refuses new ones, `close`
 *          drains and shuts the container down once, a failing generated boot aborts its signal and closes the
 *          container before the rejection, the generated boot gets the ready container and a
 *          signal that only `close` aborts (no url: the boot uses its Encore database's), SIGTERM closes and exits 0 (1 after reporting a failed
 *          shutdown), `guard` runs the contributed `RequestGuard`s by order and stops at the first refusal, and
 *          `/readyz` runs the given indicators and every bound `HealthIndicator`, answering a bare `ready` or `not_ready` and
 *          reporting the down one by name (`NotReadyError`, STA-3274); with
 *          a bound `Tracer`, each call runs in `continueTrace` with a carrier `guard` fills (once the guards pass) from
 *          the request's `traceparent` and edge request id; the drain stops waiting at its deadline
 *          (`HttpConfig.drainTimeoutSeconds`, 20 s by default or a host's override), reports one `DrainTimeoutError`
 *          with the calls still running and lets `close` and SIGTERM shut down, and leaves no timer when the calls
 *          settle in time. Dev sign-in keys (`STACKRA_DEV_ISSUER_KEYS`) fail boot wherever the one environment reader
 *          answers anything but `dev` (a `test` run, a named deployment, a production platform that set no variable),
 *          before the generated boot runs and with the container shut down, even under a host override of
 *          `BearerConfig` that carries a free-string `environment = "dev"`; and they boot under `dev` (STA-2795,
 *          STA-2844). The app carries the bound `ErrorReporter`, else the console reporter, for the adapters'
 *          `answerFailure`; `run` reports an unexpected rejection once (never a refusal or a gone client), and the process
 *          handlers are installed while the app runs and removed by `close` (STA-3953).
 * Boundary: test only; boots real containers; `process.exit` is mocked and signals are emitted as events; the
 *           deadline tests fake only `setTimeout` and `clearTimeout`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0295 (decisions 7 to 9); ADR 0263; ADR 0260 (decision 4); ADR 0457;
 *                     ADR 0143 (decision 3: draining timeouts); ADR 0206 (amendment of 2026-11-26); ADR 0296
 *                     (amendment 2026-11-26).
 */
import { Driver, Module, Service } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import { HealthIndicator, HealthStatus, Metrics, Tracer } from "@stackra/contracts";
import type { HealthReport, TraceAttributes, TraceCarrier, TraceSpan } from "@stackra/contracts";
import { ConfigInvalidError } from "@stackra/config";
import { isRefusal, MemoryErrorReporterDriver } from "@stackra/errors";
import { ErrorReporter } from "@stackra/errors/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BearerConfig } from "#config/bearer.config";
import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { RequestGuard } from "#server/bases/request-guard.base";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { AppDrainingError } from "#server/errors/app-draining.error";
import { AppOverloadedError } from "#server/errors/app-overloaded.error";
import { DrainTimeoutError } from "#server/errors/drain-timeout.error";
import { NotReadyError } from "#server/errors/not-ready.error";
import { createApp } from "#server/functions/create-app.function";

/** Records its shutdown. */
class LedgerService extends Service {
  static closed = 0;

  onApplicationShutdown(): void {
    LedgerService.closed += 1;
  }
}

class OrdersModule extends Module({ exports: [LedgerService] }) {}

class CancelOrderAction {}

/** A call that never settles. */
function hang(): Promise<never> {
  return new Promise<never>(() => {
    // Never resolves: a hung call.
  });
}

const wiring: Wiring = {
  member: "commerce",
  root: OrdersModule,
  modules: { orders: { exports: [LedgerService], dependsOn: [], type: OrdersModule } },
  bindings: [
    { module: "orders", kind: "service", provide: LedgerService },
    { module: "orders", kind: "action", provide: CancelOrderAction },
  ],
};

/** A call that settles when its `finish` is called, counting itself in `started` once it runs. */
function gated(started: string[], name: string) {
  const gate: { finish?: () => void } = {};
  const call = () =>
    new Promise<string>((resolve) => {
      started.push(name);
      gate.finish = () => resolve(name);
    });
  return { gate, call };
}

describe("createApp (server)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    LedgerService.closed = 0;
  });

  it("carries the member key, readiness and the classes by kind", async () => {
    const app = await createApp(OrdersModule, { wiring });
    expect(app.key).toBe("commerce");
    expect(app.ready()).toBe(true);
    expect(app.handlers.byKind.get("action")).toEqual([CancelOrderAction]);
    expect(app.handlers.byKind.get("service")).toEqual([LedgerService]);
    await app.close();
  });

  it("carries the bound ErrorReporter for the adapters, else the console reporter", async () => {
    const fallback = await createApp(OrdersModule, { wiring });
    expect(fallback.reporter).toBeInstanceOf(ConsoleErrorReporterDriver);
    await fallback.close();
    const bound = await createApp(OrdersModule, {
      wiring: {
        ...wiring,
        drivers: [
          {
            port: ErrorReporter,
            candidates: { memory: () => Promise.resolve(MemoryErrorReporterDriver) },
          },
        ],
      },
    });
    expect(bound.reporter).toBeInstanceOf(MemoryErrorReporterDriver);
    await bound.close();
  });

  it("answers the health routes through probe, with the given indicators", async () => {
    class UpIndicator extends HealthIndicator {
      readonly name = "postgres";

      async check(): Promise<HealthReport> {
        return { status: HealthStatus.Up };
      }
    }
    const app = await createApp(OrdersModule, { wiring, health: [new UpIndicator()] });
    expect(await app.probe("GET", "/healthz")).toEqual({ status: 200, body: { status: "up" } });
    expect(await app.probe("GET", "/readyz")).toEqual({ status: 200, body: { status: "ready" } });
    await app.drain();
    expect((await app.probe("GET", "/healthz"))?.status).toBe(503);
    expect((await app.probe("GET", "/readyz"))?.status).toBe(503);
    await app.close();
  });

  it("runs every bound HealthIndicator in /readyz and reports the down one by name, never in the body", async () => {
    class DatabaseIndicator extends HealthIndicator {
      readonly name = "database";

      async check(): Promise<HealthReport> {
        return { status: HealthStatus.Down, detail: "db.internal refused" };
      }
    }
    class CacheIndicator extends HealthIndicator {
      readonly name = "cache";

      async check(): Promise<HealthReport> {
        return { status: HealthStatus.Up };
      }
    }
    const bound: Wiring = {
      ...wiring,
      bindings: [...(wiring.bindings ?? []), { module: "orders", provide: DatabaseIndicator }],
    };
    const reported: unknown[] = [];
    /** Keeps what the app reports: the down names reach the reporter, not the public body. */
    class RecordingReporterDriver extends Driver(ErrorReporter) {
      report(error: unknown): void {
        reported.push(error);
      }
    }
    const recorded: Wiring = {
      ...bound,
      drivers: [
        {
          port: ErrorReporter,
          candidates: { memory: () => Promise.resolve(RecordingReporterDriver) },
        },
      ],
    };
    const app = await createApp(OrdersModule, { wiring: recorded, health: [new CacheIndicator()] });
    expect(await app.probe("GET", "/readyz")).toEqual({
      status: 503,
      body: { status: "not_ready" },
    });
    expect(reported).toEqual([expect.any(NotReadyError)]);
    expect((reported[0] as NotReadyError).down).toEqual(["database"]);
    await app.close();
  });

  it("runs a call on a request container", async () => {
    const app = await createApp(OrdersModule, { wiring });
    const ledger = await app.handlers.run((container) => container.get(LedgerService));
    expect(ledger).toBeInstanceOf(LedgerService);
    await app.close();
  });

  it("drains: waits for calls in flight, then refuses new ones", async () => {
    const app = await createApp(OrdersModule, { wiring });
    const gate: { finish?: (value: string) => void } = {};
    const slow = app.handlers.run(
      () =>
        new Promise<string>((resolve) => {
          gate.finish = resolve;
        }),
    );
    let drained = false;
    const draining = app.drain().then(() => (drained = true));
    expect(app.ready()).toBe(false);
    await vi.waitFor(() => expect(gate.finish).toBeDefined());
    expect(drained).toBe(false);
    gate.finish?.("done");
    await expect(slow).resolves.toBe("done");
    await draining;
    expect(drained).toBe(true);
    const refused = await app.handlers.run(() => "late").catch((error: unknown) => error);
    expect(isRefusal(refused, AppDrainingError)).toBe(true);
    await app.close();
  });

  it("does not let a failed call block the drain", async () => {
    const app = await createApp(OrdersModule, { wiring });
    await expect(app.handlers.run(() => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(app.drain()).resolves.toBeUndefined();
    await app.close();
  });

  it("closes once: drains, then shuts the container down", async () => {
    const app = await createApp(OrdersModule, { wiring });
    await Promise.all([app.close(), app.close()]);
    expect(LedgerService.closed).toBe(1);
    expect(app.ready()).toBe(false);
  });

  it("boots with the ready container and only a signal, and aborts the signal on close", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/commerce");
    const seen: { container?: Container; keys?: string[]; signal?: AbortSignal } = {};
    const app = await createApp(OrdersModule, {
      wiring,
      boot: async (container, options) => {
        seen.container = container;
        seen.keys = Object.keys(options);
        seen.signal = options.signal;
      },
    });
    expect(seen.container?.get(LedgerService)).toBeInstanceOf(LedgerService);
    // the boot takes its url from the service's Encore database, never from DATABASE_URL
    expect(seen.keys).toEqual(["signal"]);
    expect(seen.signal?.aborted).toBe(false);
    await app.drain();
    expect(seen.signal?.aborted).toBe(false);
    await app.close();
    expect(seen.signal?.aborted).toBe(true);
    vi.unstubAllEnvs();
  });

  describe("dev sign-in keys (STA-2795)", () => {
    const SET = JSON.stringify({
      keys: [{ kty: "EC", crv: "P-256", x: "x", y: "y", kid: "stackra-dev-1" }],
    });
    const bearerWiring: Wiring = {
      ...wiring,
      config: [{ key: "app.bearer", provide: BearerConfig }],
    };

    afterEach(() => {
      vi.unstubAllEnvs();
      PLATFORM_ENVIRONMENT_HOST.current = undefined;
    });

    /** Boots with the dev keys and expects the refusal before the generated boot, with the container shut down. */
    async function refusesToBoot(app: Wiring = bearerWiring): Promise<void> {
      vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", SET);
      const boot = vi.fn(async () => {});
      const failure = await createApp(OrdersModule, { wiring: app, boot }).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(ConfigInvalidError);
      expect((failure as ConfigInvalidError).issues[0]?.path).toBe("STACKRA_DEV_ISSUER_KEYS");
      expect(boot).not.toHaveBeenCalled();
      expect(LedgerService.closed).toBe(1);
    }

    it.each(["test", "preview", "staging", "production"])(
      "never boots with them in STACKRA_ENVIRONMENT=%s, and never runs the generated boot",
      async (environment) => {
        vi.stubEnv("STACKRA_ENVIRONMENT", environment);
        await refusesToBoot();
      },
    );

    it("never boots with them on a production platform that set no STACKRA_ENVIRONMENT", async () => {
      vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
      PLATFORM_ENVIRONMENT_HOST.current = { name: "acme-prod", type: "production", cloud: "aws" };
      await refusesToBoot();
    });

    it("never boots with them under a host override that names environment dev", async () => {
      // the old free-string app.bearer.environment, now set by a host's BearerConfig subclass: it turns nothing on
      class DevBearerConfig extends BearerConfig {
        environment = "dev";
      }
      vi.stubEnv("STACKRA_ENVIRONMENT", undefined);
      PLATFORM_ENVIRONMENT_HOST.current = { name: "acme-prod", type: "production", cloud: "aws" };
      await refusesToBoot({
        ...wiring,
        config: [{ key: "app.bearer", provide: BearerConfig, override: DevBearerConfig }],
      });
    });

    it("boots with them under stackra dev, and with none anywhere", async () => {
      vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", SET);
      vi.stubEnv("STACKRA_ENVIRONMENT", "dev");
      await (await createApp(OrdersModule, { wiring: bearerWiring })).close();
      vi.stubEnv("STACKRA_DEV_ISSUER_KEYS", undefined);
      vi.stubEnv("STACKRA_ENVIRONMENT", "production");
      await (await createApp(OrdersModule, { wiring: bearerWiring })).close();
    });
  });

  it("rejects when the boot fails, aborting its signal and closing the container first", async () => {
    let signal: AbortSignal | undefined;
    await expect(
      createApp(OrdersModule, {
        wiring,
        boot: (_container, options) => {
          signal = options.signal;
          return Promise.reject(new Error("no database"));
        },
      }),
    ).rejects.toThrow("no database");
    // The pool and every disposable are released before the rejection fails the process (review L2).
    expect(LedgerService.closed).toBe(1);
    expect(signal?.aborted).toBe(true);
  });

  it("closes and exits 0 on SIGTERM, and stops listening once closed", async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
    const before = process.listenerCount("SIGTERM");
    const app = await createApp(OrdersModule, { wiring });
    expect(process.listenerCount("SIGTERM")).toBe(before + 1);
    process.emit("SIGTERM");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
    expect(LedgerService.closed).toBe(1);
    expect(process.listenerCount("SIGTERM")).toBe(before);
    expect(app.ready()).toBe(false);
  });

  it("reports a failed shutdown and exits 1", async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
    const write = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(LedgerService.prototype, "onApplicationShutdown").mockImplementation(() => {
      throw new Error("flush failed");
    });
    await createApp(OrdersModule, { wiring });
    process.emit("SIGINT");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
    expect(write).toHaveBeenCalled();
  });

  describe("drain deadline", () => {
    /** Keeps what the app reports. */
    class RecordingErrorReporterDriver extends Driver(ErrorReporter) {
      static readonly errors: unknown[] = [];

      report(error: unknown): void {
        RecordingErrorReporterDriver.errors.push(error);
      }
    }

    /** A host's `app.http` override with a 2-second drain deadline. */
    class ShortDrainHttpConfig extends HttpConfig {
      override drainTimeoutSeconds = 2;
    }

    const reported: Wiring = {
      ...wiring,
      drivers: [
        {
          port: ErrorReporter,
          candidates: { memory: () => Promise.resolve(RecordingErrorReporterDriver) },
        },
      ],
    };

    afterEach(() => {
      vi.useRealTimers();
      RecordingErrorReporterDriver.errors.length = 0;
    });

    it("stops waiting at 20 s by default, reports the calls still running and resolves", async () => {
      const app = await createApp(OrdersModule, { wiring: reported });
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      void app.handlers.run(hang);
      void app.handlers.run(hang);
      let drained = false;
      const draining = app.drain().then(() => (drained = true));
      await vi.advanceTimersByTimeAsync(19_999);
      expect(drained).toBe(false);
      expect(RecordingErrorReporterDriver.errors).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      await draining;
      expect(drained).toBe(true);
      expect(RecordingErrorReporterDriver.errors).toHaveLength(1);
      const [error] = RecordingErrorReporterDriver.errors;
      expect(error).toBeInstanceOf(DrainTimeoutError);
      expect(error).toMatchObject({ pending: 2, timeoutSeconds: 20 });
      await app.close();
      expect(LedgerService.closed).toBe(1);
    });

    it("takes the deadline from a host's HttpConfig", async () => {
      const app = await createApp(OrdersModule, {
        wiring: {
          ...reported,
          config: [{ key: "app.http", provide: HttpConfig, override: ShortDrainHttpConfig }],
        },
      });
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      void app.handlers.run(hang);
      let drained = false;
      const draining = app.drain().then(() => (drained = true));
      await vi.advanceTimersByTimeAsync(1999);
      expect(drained).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await draining;
      expect(RecordingErrorReporterDriver.errors).toEqual([
        expect.objectContaining({ pending: 1, timeoutSeconds: 2 }),
      ]);
      await app.close();
    });

    it("shuts the container down and exits 0 on SIGTERM when a call hangs", async () => {
      const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
      const app = await createApp(OrdersModule, { wiring: reported });
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      void app.handlers.run(hang);
      process.emit("SIGTERM");
      await vi.advanceTimersByTimeAsync(20_000);
      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
      expect(LedgerService.closed).toBe(1);
      expect(RecordingErrorReporterDriver.errors).toEqual([expect.any(DrainTimeoutError)]);
    });

    it("reports nothing and leaves no timer when the calls settle in time", async () => {
      const app = await createApp(OrdersModule, { wiring: reported });
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const gate: { finish?: () => void } = {};
      const slow = app.handlers.run(
        () =>
          new Promise<void>((resolve) => {
            gate.finish = resolve;
          }),
      );
      const draining = app.drain();
      await vi.advanceTimersByTimeAsync(5000);
      expect(vi.getTimerCount()).toBe(1);
      gate.finish?.();
      await slow;
      await draining;
      expect(vi.getTimerCount()).toBe(0);
      expect(RecordingErrorReporterDriver.errors).toEqual([]);
      await app.close();
    });
  });

  describe("guard", () => {
    const seen: string[] = [];

    class ScopeGuard extends RequestGuard {
      check(request: Request): void {
        seen.push(`scope ${new URL(request.url).pathname}`);
      }
    }

    class EdgeGuard extends RequestGuard {
      override get order(): number {
        return -100;
      }

      async check(request: Request): Promise<void> {
        seen.push("edge");
        if (request.headers.get("x-edge") === "unsigned") throw new Error("unsigned");
      }
    }

    const guarded: Wiring = {
      ...wiring,
      bindings: [
        ...(wiring.bindings ?? []),
        { module: "orders", kind: "service", provide: ScopeGuard },
        { module: "orders", kind: "service", provide: EdgeGuard },
      ],
    };

    afterEach(() => {
      seen.length = 0;
    });

    it("runs every contributed guard on the request container, lowest order first", async () => {
      const app = await createApp(OrdersModule, { wiring: guarded });
      await app.handlers.run((container) =>
        app.handlers.guard(new Request("https://api.example/orders"), container),
      );
      expect(seen).toEqual(["edge", "scope /orders"]);
      await app.close();
    });

    it("rejects with the first refusal and runs no later guard", async () => {
      const app = await createApp(OrdersModule, { wiring: guarded });
      const request = new Request("https://api.example/orders", {
        headers: { "x-edge": "unsigned" },
      });
      await expect(
        app.handlers.run((container) => app.handlers.guard(request, container)),
      ).rejects.toThrow("unsigned");
      expect(seen).toEqual(["edge"]);
      await app.close();
    });

    it("lets every request through when nothing contributes a guard", async () => {
      const app = await createApp(OrdersModule, { wiring });
      await expect(
        app.handlers.run((container) =>
          app.handlers.guard(new Request("https://api.example/"), container),
        ),
      ).resolves.toBeUndefined();
      await app.close();
    });
  });

  describe("trace", () => {
    /** Records the carrier each call ran with, as it stood when the call settled. */
    class CarrierTracer extends Driver(Tracer) {
      static carriers: TraceCarrier[] = [];

      span<T>(
        _name: string,
        _attributes: TraceAttributes,
        work: (span: TraceSpan) => Promise<T>,
      ): Promise<T> {
        return work({ set: () => undefined, fail: () => undefined });
      }

      async continueTrace<T>(carrier: TraceCarrier, work: () => Promise<T>): Promise<T> {
        try {
          return await work();
        } finally {
          CarrierTracer.carriers.push({ ...carrier });
        }
      }

      traceparent(): string | undefined {
        return undefined;
      }
    }

    const traced: Wiring = {
      ...wiring,
      drivers: [{ port: Tracer, candidates: { carrier: () => Promise.resolve(CarrierTracer) } }],
    };

    afterEach(() => {
      CarrierTracer.carriers = [];
    });

    it("continues the request's trace with its traceparent and request id once the guards pass", async () => {
      const app = await createApp(OrdersModule, { wiring: traced });
      const traceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
      const request = new Request("https://api.example/orders", {
        headers: { traceparent, [EdgeHeader.RequestId]: "req-1" },
      });
      await app.handlers.run((container) => app.handlers.guard(request, container));
      await app.handlers.run(() => "no guard");
      expect(CarrierTracer.carriers).toEqual([{ traceparent, requestId: "req-1" }, {}]);
      await app.close();
    });
  });
  describe("load shedding", () => {
    /** Keeps every counter the app records. */
    class MemoryMetricsDriver extends Driver(Metrics) {
      static readonly counted: { name: string; delta: number; attributes?: TraceAttributes }[] = [];

      counter(name: string, delta: number, attributes?: TraceAttributes): void {
        MemoryMetricsDriver.counted.push({ name, delta, ...(attributes ? { attributes } : {}) });
      }

      histogram(): void {
        // Not recorded by createApp.
      }

      gauge(): void {
        // Not recorded by createApp.
      }
    }

    /** One call at once, one more waiting at most 500 ms. */
    class TightHttpConfig extends HttpConfig {
      override maxConcurrentCalls = 1;

      override maxQueuedCalls = 1;

      override maxQueueWaitMs = 500;
    }

    /** Load shedding off. */
    class UnboundedHttpConfig extends HttpConfig {
      override maxConcurrentCalls = 0;
    }

    /** A host's allowed browser origin. */
    class AcmeCorsConfig extends CorsConfig {
      override allowedOrigins = ["https://app.acme.example"];
    }

    const tight: Wiring = {
      ...wiring,
      config: [
        { key: "app.http", provide: HttpConfig, override: TightHttpConfig },
        { key: "app.cors", provide: CorsConfig, override: AcmeCorsConfig },
      ],
      drivers: [
        { port: Metrics, candidates: { memory: () => Promise.resolve(MemoryMetricsDriver) } },
      ],
    };

    afterEach(() => {
      vi.useRealTimers();
      MemoryMetricsDriver.counted.length = 0;
    });

    it("runs at most maxConcurrentCalls at once, queues the next and turns the rest away as overloaded", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const started: string[] = [];
      const first = gated(started, "first");
      const second = gated(started, "second");
      const running = app.handlers.run(first.call);
      const queued = app.handlers.run(second.call);
      await vi.waitFor(() => expect(started).toEqual(["first"]));
      const refused = await app.handlers.run(() => "third").catch((error: unknown) => error);
      expect(isRefusal(refused, AppOverloadedError)).toBe(true);
      expect(refused).toMatchObject({ code: "app_overloaded", retryAfterMs: 1000 });
      expect(MemoryMetricsDriver.counted).toEqual([
        { name: "app.calls.shed", delta: 1, attributes: { reason: "overloaded" } },
      ]);
      first.gate.finish?.();
      await expect(running).resolves.toBe("first");
      await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
      second.gate.finish?.();
      await expect(queued).resolves.toBe("second");
      await expect(app.handlers.run(() => "after")).resolves.toBe("after");
      await app.close();
    });

    it("turns a queued call away once maxQueueWaitMs passes without a place", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const started: string[] = [];
      const first = gated(started, "first");
      const running = app.handlers.run(first.call);
      const queued = app.handlers
        .run(() => started.push("queued"))
        .catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(499);
      expect(started).toEqual(["first"]);
      await vi.advanceTimersByTimeAsync(1);
      expect(isRefusal(await queued, AppOverloadedError)).toBe(true);
      first.gate.finish?.();
      await running;
      expect(started).toEqual(["first"]);
      await app.close();
    });

    it("lets a queued call whose request aborts leave the queue at once, with the request's reason", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const started: string[] = [];
      const first = gated(started, "first");
      const running = app.handlers.run(first.call);
      await vi.waitFor(() => expect(started).toEqual(["first"]));
      const request = new AbortController();
      const queued = app.handlers
        .run(() => started.push("aborted"), { signal: request.signal })
        .catch((error: unknown) => error);
      const reason = new Error("client went away");
      request.abort(reason);
      expect(await queued).toBe(reason);
      // the aborted call's queue place is free again: the next call waits for a place instead of being turned away
      const second = gated(started, "second");
      const next = app.handlers.run(second.call);
      first.gate.finish?.();
      await expect(running).resolves.toBe("first");
      await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
      second.gate.finish?.();
      await expect(next).resolves.toBe("second");
      expect(MemoryMetricsDriver.counted).toEqual([]);
      await app.close();
    });

    it("takes no place for a call whose request already aborted", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const request = new AbortController();
      const reason = new Error("client went away");
      request.abort(reason);
      const ran = vi.fn();
      await expect(app.handlers.run(ran, { signal: request.signal })).rejects.toBe(reason);
      expect(ran).not.toHaveBeenCalled();
      await expect(app.handlers.run(() => "next")).resolves.toBe("next");
      await app.close();
    });

    it("lets a failed call give its place back", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      await expect(app.handlers.run(() => Promise.reject(new Error("boom")))).rejects.toThrow(
        "boom",
      );
      await expect(app.handlers.run(() => "next")).resolves.toBe("next");
      await app.close();
    });

    it("counts a queued call as in flight, so the drain waits for it", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const started: string[] = [];
      const first = gated(started, "first");
      const second = gated(started, "second");
      const running = app.handlers.run(first.call);
      const queued = app.handlers.run(second.call);
      await vi.waitFor(() => expect(started).toEqual(["first"]));
      let drained = false;
      const draining = app.drain().then(() => (drained = true));
      first.gate.finish?.();
      await running;
      await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
      expect(drained).toBe(false);
      second.gate.finish?.();
      await queued;
      await draining;
      expect(drained).toBe(true);
      await app.close();
    });

    it("runs a cron call ({ shed: false }) at once while the bulkhead and its queue are full", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const started: string[] = [];
      const first = gated(started, "first");
      const second = gated(started, "second");
      const running = app.handlers.run(first.call);
      const queued = app.handlers.run(second.call);
      await vi.waitFor(() => expect(started).toEqual(["first"]));
      const refused = await app.handlers.run(() => "http").catch((error: unknown) => error);
      expect(isRefusal(refused, AppOverloadedError)).toBe(true);
      const cron = gated(started, "cron");
      const fired = app.handlers.run(cron.call, { shed: false });
      await vi.waitFor(() => expect(started).toEqual(["first", "cron"]));
      expect(MemoryMetricsDriver.counted).toHaveLength(1);
      // In flight like any call: a drain waits for the cron run, and a draining app refuses the next one.
      let drained = false;
      const draining = app.drain().then(() => (drained = true));
      first.gate.finish?.();
      await running;
      await vi.waitFor(() => expect(started).toEqual(["first", "cron", "second"]));
      second.gate.finish?.();
      await queued;
      await Promise.resolve();
      expect(drained).toBe(false);
      const late = await app.handlers
        .run(() => "late", { shed: false })
        .catch((error: unknown) => error);
      expect(isRefusal(late, AppDrainingError)).toBe(true);
      cron.gate.finish?.();
      await expect(fired).resolves.toBe("cron");
      await draining;
      expect(drained).toBe(true);
      await app.close();
    });

    it("runs 1024 calls at once by default and queues the 1025th", async () => {
      const app = await createApp(OrdersModule, { wiring });
      const started: string[] = [];
      const calls = Array.from({ length: 1025 }, (_, index) => gated(started, String(index)));
      const settled = calls.map(({ call }) => app.handlers.run(call));
      await vi.waitFor(() => expect(started).toHaveLength(1024));
      await Promise.resolve();
      expect(started).toHaveLength(1024);
      calls[0]?.gate.finish?.();
      await vi.waitFor(() => expect(started).toHaveLength(1025));
      for (const { gate } of calls) gate.finish?.();
      await Promise.all(settled);
      await app.close();
    });

    it("sheds nothing when a host sets maxConcurrentCalls to 0", async () => {
      const app = await createApp(OrdersModule, {
        wiring: {
          ...wiring,
          config: [{ key: "app.http", provide: HttpConfig, override: UnboundedHttpConfig }],
        },
      });
      const started: string[] = [];
      const calls = Array.from({ length: 2000 }, (_, index) => gated(started, String(index)));
      const settled = calls.map(({ call }) => app.handlers.run(call));
      await vi.waitFor(() => expect(started).toHaveLength(2000));
      for (const { gate } of calls) gate.finish?.();
      await Promise.all(settled);
      await app.close();
    });

    it("answers an overloaded call 503 with its envelope, Retry-After, no-store and the CORS headers", async () => {
      const app = await createApp(OrdersModule, { wiring: tight });
      const request = new Request("https://api.example/orders", {
        headers: { origin: "https://app.acme.example" },
      });
      const response = await app.handlers.shed(
        request,
        AppOverloadedError.create({ retryAfterMs: 1500 }),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("2");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("access-control-allow-origin")).toBe("https://app.acme.example");
      expect(await response.json()).toMatchObject({
        code: "app_overloaded",
        category: "unavailable",
        retryable: true,
      });
      await app.close();
    });

    it("answers a draining refusal 503 without a wait", async () => {
      const app = await createApp(OrdersModule, { wiring });
      const response = await app.handlers.shed(
        new Request("https://api.example/orders"),
        AppDrainingError.create(),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBeNull();
      expect(await response.json()).toMatchObject({ code: "app_draining" });
      await app.close();
    });

    it("rethrows anything it does not shed", async () => {
      const app = await createApp(OrdersModule, { wiring });
      const boom = new Error("boom");
      await expect(app.handlers.shed(new Request("https://api.example/"), boom)).rejects.toBe(boom);
      await app.close();
    });
  });

  describe("report once (STA-3953)", () => {
    /** Keeps what the app reports. */
    class OnceErrorReporterDriver extends Driver(ErrorReporter) {
      static readonly errors: unknown[] = [];

      report(error: unknown): void {
        OnceErrorReporterDriver.errors.push(error);
      }
    }

    const once: Wiring = {
      ...wiring,
      drivers: [
        {
          port: ErrorReporter,
          candidates: { memory: () => Promise.resolve(OnceErrorReporterDriver) },
        },
      ],
    };

    afterEach(() => {
      OnceErrorReporterDriver.errors.length = 0;
    });

    it("reports a run's unexpected rejection once, a refusal or a gone client never", async () => {
      const app = await createApp(OrdersModule, { wiring: once });
      const boom = new Error("cron step failed");
      await expect(app.handlers.run(() => Promise.reject(boom), { shed: false })).rejects.toBe(
        boom,
      );
      await expect(app.handlers.run(() => Promise.reject(boom))).rejects.toBe(boom);
      await expect(
        app.handlers.run(() => Promise.reject(AppDrainingError.create())),
      ).rejects.toSatisfy((error: unknown) => isRefusal(error));
      const controller = new AbortController();
      controller.abort(new Error("client went away"));
      await expect(
        app.handlers.run(() => Promise.reject(new Error("aborted")), { signal: controller.signal }),
      ).rejects.toThrow();
      expect(OnceErrorReporterDriver.errors).toEqual([boom]);
      await app.close();
    });

    it("installs the process handlers while it runs and removes them on close", async () => {
      const before = process.listeners("unhandledRejection");
      const app = await createApp(OrdersModule, { wiring: once });
      const listener = process.listeners("unhandledRejection").at(-1) as (reason: unknown) => void;
      expect(before).not.toContain(listener);
      const forgotten = new Error("forgotten promise");
      listener(forgotten);
      expect(OnceErrorReporterDriver.errors).toEqual([forgotten]);
      await app.close();
      expect(process.listeners("unhandledRejection")).not.toContain(listener);
    });
  });
});
