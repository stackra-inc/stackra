/**
 * Stackra file contract:
 * Purpose: `createWorkerService`, the Workers target of a Stackra service (ADR 0542): returns the `WorkerService` whose
 *          `fetch` answers the version route, the probes (`/healthz`, `/readyz` through `answerProbe` and `readinessOf`
 *          over every bound `HealthIndicator`) and WebSocket upgrades and serves the route table through `answerWorkerCall`; whose
 *          `queue` hands each batch to the handler of its queue (by its exact name, else by the name after the
 *          per-environment prefix Runway deploys it under, `queueHandlerOf`); and whose `scheduled` hands each Cron Trigger firing
 *          to the handler of its cron expression.
 *          - Boot, once per isolate, from the first invocation's bindings: `resolveWorkerEnv` (vars, Worker secrets and
 *            the Secrets Store refs), the running environment through the one reader (`readEnvironment` with the
 *            Worker's platform report, `WORKER_PLATFORM`), settled for `runningEnvironment`, then `bootApp` with
 *            Runway's values of that environment, the dev-keys refusal outside `dev` (`devIssuerKeys`), and the
 *            generated boot hook. A failed boot closes what it built and is retried by the next invocation.
 *          - Per invocation: a request container (`container.forRequest()`), the invocation scopes around the work
 *            (outermost first: the Hyperdrive connection of the invocation), and, when a `Tracer` is bound, the work
 *            inside `Tracer.continueTrace` with a carrier the request guards fill (`WORKER_TRACE_CARRIERS`).
 *          - The correlation id of a request: its request id (`x-request-id`, else the legacy edge name until 0.39.0),
 *            else the `traceparent`'s trace id, else `cf-ray`, else a minted `req_` id (`correlationIdOf`); every
 *            answer echoes it in `x-request-id`. A batch runs under the one id its messages carry from the request
 *            that produced them (`correlationIdOfBatch`), else a minted one; a firing mints one, which the jobs it
 *            queues carry on. Each invocation runs inside `withTelemetryContext` with its id, so every log line, span,
 *            report and outbox row of it names the id (ADR 0147 amendment of 2026-12-09).
 *          - After every invocation, the buffering telemetry drivers the isolate bound (the `Tracer`, the `Metrics`,
 *            the `Logger` and the `ErrorReporter`, each only when it has `flush()`, as the OTLP and Sentry drivers
 *            and the channel logger over the OTLP log reporter do) are flushed
 *            through `ctx.waitUntil`, because a Worker's timers and sends stop once its invocation ends: without it the
 *            spans, metrics and reports of a call would wait for a timer that never fires.
 * Boundary: nothing a request or message carries can crash the isolate: `fetch` answers RFC 9457 problem details
 *           (the ADR 0140 envelope plus `type`, `title`, `status` and `kind`, ADR 0232 amendment of 2026-12-09)
 *           (`answerFailure`: a refusal its status, anything else reported once and 500 `internal`), `queue` reports a
 *           throw and retries every message the handler did not settle, `scheduled` reports a throw and rethrows so the
 *           runtime records the failed firing. Every report goes through `reportOnce`, so an error an inner layer
 *           reported (the pipeline's transport, a job's attempt, a cron step) is never reported twice (ADR 0232
 *           amendment of 2026-12-09). A path no route serves is 404 `not_found`; a path served under another
 *           method only is 405 `method_not_allowed` with `Allow`; an `OPTIONS` preflight on a served path is answered
 *           by `answerWorkerCall`. The request guards run once per request: inside `serveGuardedCall` for a routed
 *           call (over the exact body bytes, ADR 0437) and before the upgrade hook for a request with
 *           `Upgrade: websocket`; the version route and the probes are unguarded, as on the engine target. Readiness
 *           runs its indicators inside the invocation scopes (an indicator may read the database, whose connection is
 *           open only inside `hyperdriveInvocation`); liveness and the version route open nothing. Every answer
 *           carries the version header (`x-stackra-version`) read from the version metadata binding, except a 101
 *           upgrade whose headers the runtime fixed. No I/O object outlives the invocation that opened it; the
 *           boot hook opens none. No Node API beyond `nodejs_compat` (AsyncLocalStorage) is used, `process` is never
 *           read, and no Cloudflare type package is imported: the types are structural.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1, 2, 4 and 5); ADR 0297; ADR 0140; ADR 0437 (server-check order); ADR 0296
 *                     (Runway's values, the environment from the runtime only); ADR 0206 (amendment of 2026-11-26: the
 *                     dev issuer never boots in a deployed environment); ADR 0184 (decision 1); ADR 0536 (gate 2).
 */
import { ENVIRONMENT_VARIABLE, readEnvironment } from "@stackra/config";
import type { PlatformEnvironment, StackraEnvironment } from "@stackra/config";
import type { Container, Wiring } from "@stackra/container";
import {
  HealthIndicator,
  Logger,
  Metrics,
  mintPublicId,
  REQUEST_ID_HEADER,
  Tracer,
  withTelemetryContext,
} from "@stackra/contracts";
import type { TraceCarrier } from "@stackra/contracts";
import {
  ErrorKind,
  isRefusal,
  problemOf,
  problemResponse,
  RateLimitedError,
  reportOnce,
  TransportCode,
} from "@stackra/errors";
import type { ErrorReporter } from "@stackra/errors/contracts";

import { BearerConfig } from "#config/bearer.config";
import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { bootApp } from "#core/functions/boot-app.function";
import type { AppSections } from "#core/types/app-sections.type";
import type { BootedApp } from "#core/types/booted-app.type";
import { PLATFORM_ENVIRONMENT_HOST } from "#server/constants/platform-environment-host.constant";
import { NotReadyError } from "#server/errors/not-ready.error";
import { answerFailure } from "#server/functions/answer-failure.function";
import { answerProbe } from "#server/functions/answer-probe.function";
import { answerRefusal } from "#server/functions/answer-refusal.function";
import { correlationIdOf } from "#server/functions/correlation-id-of.function";
import { devIssuerKeys } from "#server/functions/dev-issuer-keys.function";
import { readinessOf } from "#server/functions/readiness-of.function";
import { WORKER_PLATFORM } from "#worker/constants/worker-platform.constant";
import { WORKER_SERVICE_DEFAULTS } from "#worker/constants/worker-service-defaults.constant";
import { WORKER_TRACE_CARRIERS } from "#worker/constants/worker-trace-carriers.constant";
import { WorkerHandlerMissingError } from "#worker/errors/worker-handler-missing.error";
import { answerWorkerCall } from "#worker/functions/answer-worker-call.function";
import { answerWorkerVersion } from "#worker/functions/answer-worker-version.function";
import { correlationIdOfBatch } from "#worker/functions/correlation-id-of-batch.function";
import { matchWorkerRoute } from "#worker/functions/match-worker-route.function";
import { resolveWorkerEnv } from "#worker/functions/resolve-worker-env.function";
import { runRequestGuards } from "#worker/functions/run-request-guards.function";
import { workerVersionOf } from "#worker/functions/worker-version-of.function";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerService } from "#worker/types/worker-service.type";
import type { WorkerServiceOptions } from "#worker/types/worker-service-options.type";

/** What one isolate keeps after its boot. */
interface Isolate {
  /** The booted container, its reporter and wiring. */
  readonly booted: BootedApp;
  /**
   * The readiness round over every bound `HealthIndicator` (`readinessOf`, as on the engine: single-flight, reused for
   * `READINESS_CACHE_MS`, a newly down set reported once as a `NotReadyError`), which `/readyz` runs.
   */
  readonly readiness: () => Promise<{ readonly down: readonly string[] }>;
  /** The bound `Tracer`, when there is one. */
  readonly tracer: Tracer | undefined;
  /** The bound telemetry drivers that buffer (`flush()`), flushed after every invocation. */
  readonly flushers: readonly Flushable[];
}

/** A telemetry driver that buffers what it sends and sends it all on `flush()` (OTLP, Sentry). */
interface Flushable {
  flush: () => Promise<unknown>;
}

/** Whether `value` is a driver with a `flush()` to call before the invocation ends. */
function isFlushable(value: unknown): value is Flushable {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { flush?: unknown }).flush === "function"
  );
}

/** A queue name prefix as Runway renders one: empty, or lower-case letters, digits and dashes ending in a dash. */
const QUEUE_PREFIX = /^[a-z0-9][a-z0-9-]*-$/;

/**
 * The handler of the queue a batch names. Runway deploys each queue as `<prefix><name>`, where the prefix is rendered per
 * environment (`{environment}-` by default, `queueNamePrefixOf`), while the entry is generated once for every
 * environment: so the exact name wins, and otherwise the longest handler name the batch's queue ends with, after a valid
 * prefix, is the one (`staging-billing-jobs` finds `billing-jobs` before `jobs`). No match answers `undefined`.
 */
function queueHandlerOf<T>(
  handlers: Readonly<Record<string, T>> | undefined,
  queue: string,
): T | undefined {
  if (handlers === undefined) return undefined;
  const exact = handlers[queue];
  if (exact !== undefined) return exact;
  let best: string | undefined;
  for (const name of Object.keys(handlers)) {
    if (!queue.endsWith(name) || !QUEUE_PREFIX.test(queue.slice(0, queue.length - name.length)))
      continue;
    if (best === undefined || name.length > best.length) best = name;
  }
  return best === undefined ? undefined : handlers[best];
}

/** The raw bindings of an invocation as a record; a runtime that hands none gives an empty one. */
function bindingsOf(raw: unknown): Readonly<Record<string, unknown>> {
  return typeof raw === "object" && raw !== null ? (raw as Readonly<Record<string, unknown>>) : {};
}

/** The platform report of an isolate: a developer machine only when a local tool declares one (fail closed). */
function platformOf(env: Readonly<Record<string, string>>): PlatformEnvironment {
  const declared = env[WORKER_PLATFORM.variable];
  if (declared === "local") return WORKER_PLATFORM.machines.local;
  if (declared === "test") return WORKER_PLATFORM.machines.test;
  return WORKER_PLATFORM.deployed;
}

/** The isolate's running environment through the one reader, settled for `runningEnvironment` (STA-2844). */
function settleEnvironment(env: Readonly<Record<string, string>>): StackraEnvironment {
  const platform = platformOf(env);
  const environment = readEnvironment(env, platform);
  PLATFORM_ENVIRONMENT_HOST.current = platform;
  PLATFORM_ENVIRONMENT_HOST.settled = environment;
  return environment;
}

/**
 * `response` with the request's correlation id in `x-request-id`, so the client holds the id its support request
 * names; a 101 upgrade whose headers the runtime fixed keeps them as they are.
 */
function echoed(response: Response, correlationId: string): Response {
  if (response.headers.get(REQUEST_ID_HEADER) === correlationId) return response;
  try {
    response.headers.set(REQUEST_ID_HEADER, correlationId);
    return response;
  } catch {
    if (response.status === 101) return response;
    // A fetched answer's headers are immutable: copy it once.
    const answer = new Response(response.body, response);
    answer.headers.set(REQUEST_ID_HEADER, correlationId);
    return answer;
  }
}

/** `response` carrying the version header; a 101 upgrade is returned as it is (its headers may be fixed). */
function stamped(response: Response, header: string, version: string | undefined): Response {
  if (version === undefined) return response;
  if (response.status === 101) {
    try {
      response.headers.set(header, version);
    } catch {
      // the runtime fixed the upgrade's headers: the socket matters more than the header
    }
    return response;
  }
  // A fetched answer's headers are immutable: copy it once.
  const answer = new Response(response.body, response);
  answer.headers.set(header, version);
  return answer;
}

/**
 * The problem details of a path no route serves (404 `not_found`) or serves under another method only (405
 * `method_not_allowed` with `Allow`), both from the one error table (ADR 0232 amendment of 2026-12-09).
 */
function unrouted(status: 404 | 405, correlationId: string, allow: readonly string[]): Response {
  if (status === 404)
    return problemResponse(problemOf({ kind: ErrorKind.NotFound }, { correlationId }));
  return problemResponse(problemOf(TransportCode.MethodNotAllowed, { correlationId }), {
    headers: { allow: allow.join(", ") },
  });
}

/** The answer of a guard's refusal on an upgrade request: as `serveGuardedCall` answers one, with no detail. */
function refusedUpgrade(error: unknown, correlationId: string): Response {
  if (!isRefusal(error)) throw error;
  if (isRefusal(error, RateLimitedError)) return answerRefusal(error, correlationId);
  // One generic refusal that names no check: the kind gives 401 or 403 (and its title), nothing else.
  const kind =
    error.kind === ErrorKind.Unauthenticated ? ErrorKind.Unauthenticated : ErrorKind.Forbidden;
  return problemResponse(problemOf({ kind, code: "request_refused", retryable: false }));
}

/** Whether `request` asks for a WebSocket upgrade. */
function isUpgrade(request: Request): boolean {
  return request.headers.get("upgrade")?.toLowerCase() === "websocket";
}

/**
 * The Workers service of `wiring`.
 *
 * @param wiring - the Workers wiring gen writes (`#stackra/wiring.worker`): worker-loadable candidates only.
 * @param options - the route table, handlers, scopes, boot hook and names gen writes into the entry.
 * @example
 * // .stackra/entry/worker.ts, written by gen
 * export default createWorkerService(wiring, { routes, queues, crons, scopes: [hyperdriveInvocation] });
 * export { LockObject } from "@stackra/locking/worker";
 */
export function createWorkerService(
  wiring: Wiring & AppSections,
  options: WorkerServiceOptions,
): WorkerService {
  const version = options.version ?? WORKER_SERVICE_DEFAULTS.version;
  const probes = options.probes ?? WORKER_SERVICE_DEFAULTS.probes;
  const scopes = options.scopes ?? [];
  // The same rows under every method, to tell a 405 from a 404 and to find an OPTIONS preflight's route.
  const anyMethod: readonly WorkerRoute[] = options.routes.map((route) => ({
    ...route,
    method: "*",
  }));
  const fallback: ErrorReporter = new ConsoleErrorReporterDriver();
  let booting: Promise<Isolate> | undefined;
  // The booted isolate once its boot resolved, read synchronously when an invocation ends.
  let ready: Isolate | undefined;

  /** Keeps the invocation alive until the isolate's buffering telemetry sent what it holds; never throws. */
  const flushAfter = (ctx: WorkerExecutionContext): void => {
    const flushers = ready?.flushers ?? [];
    if (flushers.length === 0) return;
    const sent = Promise.allSettled(
      flushers.map((flusher) => Promise.resolve().then(() => flusher.flush())),
    );
    try {
      ctx.waitUntil(sent);
    } catch {
      // a runtime without waitUntil (a hand-built test context): the sends still run, unawaited
    }
  };

  /** The isolate's boot; a rejected one is forgotten so the next invocation retries it. */
  const boot = (invocation: WorkerInvocation): Promise<Isolate> =>
    (booting ??= (async (): Promise<Isolate> => {
      const resolved = await resolveWorkerEnv(
        invocation.env,
        options.secrets ?? [],
        options.environment,
      );
      const environment = settleEnvironment(resolved);
      const booted = await bootApp(wiring, {
        env: { ...resolved, [ENVIRONMENT_VARIABLE]: environment },
        ...(options.runway === undefined ? {} : { runway: options.runway }),
      });
      const { container } = booted;
      try {
        // Dev sign-in keys outside dev fail the boot, judged by the reader's answer (STA-2795), as on the engine.
        if (container.has(BearerConfig)) devIssuerKeys(container.get(BearerConfig), environment);
        await options.boot?.(container, invocation);
      } catch (error) {
        await container.close();
        throw error;
      }
      // A Set, so an indicator bound twice runs once.
      const indicators = [...new Set(container.getAll(HealthIndicator))];
      // The down names reach the reporter only, never the public body (STA-3274), as `createApp` does.
      const readiness = readinessOf(indicators, {
        onNotReady: (down) => reportOnce(booted.reporter, new NotReadyError(down)),
      });
      const tracer = container.has(Tracer) ? container.get(Tracer) : undefined;
      const metrics = container.has(Metrics) ? container.get(Metrics) : undefined;
      // The logger hands its flush on to a buffering `LogReporter` (OTLP logs), so log lines leave with the spans.
      const logger = container.has(Logger) ? container.get(Logger) : undefined;
      // A Set, so a driver bound under two ports is flushed once.
      const flushers = [...new Set<unknown>([tracer, metrics, logger, booted.reporter])].filter(
        isFlushable,
      );
      ready = { booted, readiness, tracer, flushers };
      return ready;
    })().catch((error: unknown) => {
      booting = undefined;
      throw error;
    }));

  /** Runs `work` in a request container of `isolate`, inside the invocation scopes and the trace. */
  const invoke = <T>(isolate: Isolate, work: (container: Container) => Promise<T>): Promise<T> => {
    const scoped = isolate.booted.container.forRequest();
    // The scopes wrap the work outermost first: scopes[0] opens first and closes last.
    const scopedWork = scopes.reduceRight<() => Promise<T>>(
      (inner, scope) => () => scope(inner),
      () => work(scoped),
    );
    if (isolate.tracer === undefined) return scopedWork();
    const carrier: TraceCarrier = {};
    WORKER_TRACE_CARRIERS.set(scoped, carrier);
    return isolate.tracer.continueTrace(carrier, scopedWork);
  };

  /** The answer of one request inside its invocation, before the version header. */
  const serve = async (request: Request, invocation: WorkerInvocation): Promise<Response> => {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    if (method === "GET" && url.pathname === version.route)
      return answerWorkerVersion(invocation.env, version.binding);
    const isolate = await boot(invocation);
    if (method === "GET" && (url.pathname === probes.health || url.pathname === probes.ready)) {
      // `answerProbe` knows the engine's paths; a Worker has no drain, so it is alive once booted.
      const state = { alive: () => true, readiness: isolate.readiness };
      // Readiness runs the indicators inside the invocation scopes, where the invocation's connection is open.
      const answer =
        url.pathname === probes.health
          ? await answerProbe("GET", "/healthz", state)
          : await invoke(isolate, () => answerProbe("GET", "/readyz", state));
      if (answer !== undefined)
        return Response.json(answer.body, {
          status: answer.status,
          headers: { "cache-control": "no-store" },
        });
    }
    return invoke(isolate, async (container) => {
      if (options.upgrade !== undefined && isUpgrade(request)) {
        try {
          await runRequestGuards(request, container);
        } catch (error) {
          return refusedUpgrade(error, invocation.correlationId);
        }
        const upgraded = await options.upgrade(request, container, invocation);
        if (upgraded !== undefined) return upgraded;
      }
      const match =
        matchWorkerRoute(options.routes, method, url.pathname) ??
        (method === "OPTIONS" ? matchWorkerRoute(anyMethod, method, url.pathname) : undefined);
      if (match !== undefined) return answerWorkerCall(request, match, container, invocation);
      const allow = [
        ...new Set(
          options.routes
            .filter((route) => matchWorkerRoute([route], route.method, url.pathname) !== undefined)
            .map((route) => route.method.toUpperCase()),
        ),
      ];
      return unrouted(allow.length === 0 ? 404 : 405, invocation.correlationId, allow);
    });
  };

  return {
    async fetch(request: Request, raw: unknown, ctx: WorkerExecutionContext): Promise<Response> {
      const env = bindingsOf(raw);
      const correlationId = correlationIdOf(request, request.headers.get("cf-ray") ?? undefined);
      const invocation: WorkerInvocation = { kind: "fetch", env, ctx, correlationId };
      let response: Response;
      try {
        response = await withTelemetryContext({ correlationId }, () => serve(request, invocation));
      } catch (error) {
        // A failed boot or a throw around the call: the booted reporter when there is one, else the console.
        const reporter = (await booting?.catch(() => undefined))?.booted.reporter ?? fallback;
        response = answerFailure(error, { correlationId, reporter });
      }
      flushAfter(ctx);
      return echoed(
        stamped(response, version.header, workerVersionOf(env, version.binding)),
        correlationId,
      );
    },

    async queue(batch, raw, ctx): Promise<void> {
      const invocation: WorkerInvocation = {
        kind: "queue",
        env: bindingsOf(raw),
        ctx,
        // the id the batch's messages carry from the request that produced them; minted only when they do not agree
        correlationId: correlationIdOfBatch(batch) ?? mintPublicId("req"),
      };
      let reporter = fallback;
      try {
        const isolate = await boot(invocation);
        reporter = isolate.booted.reporter;
        const handler = queueHandlerOf(options.queues, batch.queue);
        if (handler === undefined) {
          reportOnce(reporter, new WorkerHandlerMissingError("queue", batch.queue), {
            correlationId: invocation.correlationId,
          });
          batch.retryAll();
          return;
        }
        await withTelemetryContext({ correlationId: invocation.correlationId }, () =>
          invoke(isolate, (container) => handler(batch, container, invocation)),
        );
      } catch (error) {
        // Every message the handler did not ack or retry itself is retried; none is lost. A failure the consumer
        // reported already (a job's attempt, an event's receipt) is not reported again (STA-3953).
        reportOnce(reporter, error, { correlationId: invocation.correlationId });
        batch.retryAll();
      } finally {
        flushAfter(ctx);
      }
    },

    async scheduled(controller, raw, ctx): Promise<void> {
      const invocation: WorkerInvocation = {
        kind: "scheduled",
        env: bindingsOf(raw),
        ctx,
        correlationId: mintPublicId("req"),
      };
      let reporter = fallback;
      try {
        const isolate = await boot(invocation);
        reporter = isolate.booted.reporter;
        const handler = options.crons?.[controller.cron];
        if (handler === undefined) {
          // The firing would fail the same way again: no runtime retry, one report.
          controller.noRetry();
          reportOnce(reporter, new WorkerHandlerMissingError("cron", controller.cron), {
            correlationId: invocation.correlationId,
          });
          return;
        }
        // the firing's id: every job it queues carries it on (`causedBy`), so their runs join it
        await withTelemetryContext({ correlationId: invocation.correlationId }, () =>
          invoke(isolate, (container) => handler(controller, container, invocation)),
        );
      } catch (error) {
        // `dispatchScheduled` reports each failed step itself and throws them marked, so a failed step is reported
        // once, there; a firing that failed around the steps (boot, the handler itself) is reported here (STA-3953).
        reportOnce(reporter, error, { correlationId: invocation.correlationId });
        throw error;
      } finally {
        flushAfter(ctx);
      }
    },
  };
}
