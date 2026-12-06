/**
 * Stackra file contract:
 * Purpose: `createApp` of the server target: boots the member's root module from the generated wiring,
 *          `process.env` and runway's generated `config` values (`options.runway`), and returns the `ServerApp` the generated Encore app imports. It owns boot order, readiness,
 *          drain, shutdown and the signal handling: SIGTERM or SIGINT drains, closes and exits 0 (1 when shutdown
 *          fails, after reporting it). Once the container is ready it awaits the member's `#stackra/boot` (when given)
 *          with a shutdown signal that `close()` aborts after the drain; the boot takes its database url from the
 *          service's Encore database, so no url passes here (STA-1401).
 *          `handlers.guard` runs the contributed `RequestGuard`s on an inbound request. When a `Tracer` is bound, each
 *          call runs inside `Tracer.continueTrace` with a carrier `handlers.guard` fills once the guards pass (the
 *          request's W3C `traceparent` and the edge's request id), so the call's spans join the caller's trace and
 *          carry `requestId` (ADR 0184 decision 1, STA-1572). `/readyz` runs the given
 *          `health` indicators plus every `HealthIndicator` the container binds (each package's health driver),
 *          resolved once after boot, through `readinessOf` (single-flight, reused for `READINESS_CACHE_MS`); the public
 *          answer is a bare `ready` or `not_ready`, and a round that finds one down reports a `NotReadyError` naming
 *          the down indicators (STA-3274). The drain waits for calls in flight for at most `HttpConfig.drainTimeoutSeconds`
 *          (read once after boot; its default when the wiring binds no `HttpConfig`); at the deadline it reports one
 *          `DrainTimeoutError` with the count still running and resolves, so a hung call never keeps the shutdown
 *          hooks from running before the platform's SIGKILL (STA-2820). The configuration reads `process.env` with
 *          `STACKRA_ENVIRONMENT` set to the running environment from the one reader (`readEnvironment`), given what the
 *          platform reported to `providePlatformEnvironment` (`runningEnvironment`), so a configuration never sees an
 *          unset or misspelt environment and a deployment never boots as `dev` (STA-2844).
 * Boundary: no HTTP server of its own: Encore (generated into `stackra-encore`) serves, and reaches the member only
 *           through `handlers`. A boot error rejects, after the generated boot's failure aborts its signal and closes
 *           the container, so the entry's top-level await fails the process with nothing left open; so do dev
 *           sign-in keys (`STACKRA_DEV_ISSUER_KEYS`) when the reader's answer is not `dev` (`devIssuerKeys`, STA-2795),
 *           checked before the generated boot runs. The outbox flush and every other shutdown step are each package's
 *           `onApplicationShutdown`, run by `close()`.
 * Runtime: node
 * Governing contract: ADR 0295 (decisions 7 to 9); ADR 0263 (decisions 1, 5 and 12); ADR 0124; ADR 0143 as amended
 *                     by 0263 (lifecycle); ADR 0014 (decision 5: the runtime provides the connection); ADR 0260
 *                     (decision 4: subscribers and relays receive once boot connects them); ADR 0457 (request guards);
 *                     ADR 0473 (the migrate and seed CLIs connect with `directDatabaseUrl`, never through here);
 *                     ADR 0143 (decision 3: draining timeouts); ADR 0296 (decision 1: runway's values; amendment
 *                     2026-11-26: the environment comes from the runtime only); STA-2844; STA-2798; ADR 0206
 *                     (amendment of 2026-11-26: the dev issuer never boots in a deployed environment).
 */
import { buildConfig, ENVIRONMENT_VARIABLE } from "@stackra/config";
import type { AnyClass, ModuleClass } from "@stackra/container";
import { HealthIndicator, Tracer } from "@stackra/contracts";
import type { TraceCarrier } from "@stackra/contracts";

import { BearerConfig } from "#config/bearer.config";
import { HttpConfig } from "#config/http.config";
import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { bootApp } from "#core/functions/boot-app.function";
import { RequestGuard } from "#server/bases/request-guard.base";
import { answerProbe } from "#server/functions/answer-probe.function";
import { readinessOf } from "#server/functions/readiness-of.function";
import { devIssuerKeys } from "#server/functions/dev-issuer-keys.function";
import { runningEnvironment } from "#server/functions/running-environment.function";
import { AppDrainingError } from "#server/errors/app-draining.error";
import { DrainTimeoutError } from "#server/errors/drain-timeout.error";
import { NotReadyError } from "#server/errors/not-ready.error";
import type { ServerApp } from "#server/types/server-app.type";
import { ServiceNotHostedError } from "#server/errors/service-not-hosted.error";
import { checkHostedServices } from "#server/functions/check-hosted-services.function";
import { isHostedService } from "#server/functions/is-hosted-service.function";
import type { ServerAppOptions } from "#server/types/server-app-options.type";
import type { ServerHandlers } from "#server/types/server-handlers.type";

/** The signals that stop a server member. */
const STOP_SIGNALS = ["SIGTERM", "SIGINT"] as const;

/** What the drain deadline resolves with, so a race tells it from the calls settling. */
const DEADLINE = Symbol("drain deadline");

/**
 * Boots `root` and returns its server app.
 *
 * @throws ConfigInvalidError or UnresolvedPortError (as a rejection) when boot fails, ConfigInvalidError too when the
 *         running environment cannot be read (a typo, `dev` on a deployed platform) or `STACKRA_HOSTED_SERVICES` cannot
 *         stand (`checkHostedServices`).
 * @example
 * export const app = await createApp(CommerceModule, { wiring, boot });
 */
export async function createApp(root: ModuleClass, options: ServerAppOptions): Promise<ServerApp> {
  // A process that does not host this member (`STACKRA_HOSTED_SERVICES`, a self-hosted target's one process per member)
  // boots nothing for it: no container, no database connection, no scheduler, no queue worker (STA-3273). A list this
  // image cannot honour (a name it does not bundle; unset on a self-hosted image of several members) refuses to start.
  checkHostedServices(options.wiring.member, options.bundle);
  if (!isHostedService(options.wiring.member)) return unhostedApp(options.wiring.member);
  const environment = runningEnvironment();
  const { container, reporter, wiring } = await bootApp(options.wiring, {
    roots: [root],
    env: { ...process.env, [ENVIRONMENT_VARIABLE]: environment },
    ...(options.runway === undefined ? {} : { runway: options.runway }),
  });
  // Dev sign-in keys outside `stackra dev` fail boot here, judged by the reader's answer and never by a configuration
  // value, so a deployment never answers a dev token (STA-2795).
  if (container.has(BearerConfig)) {
    try {
      devIssuerKeys(container.get(BearerConfig), environment);
    } catch (error) {
      await container.close();
      throw error;
    }
  }
  const shutdown = new AbortController();
  // A failing boot (a dev seeder, a refused connection) closes the container, so the pool and every disposable it
  // holds are released before the rejection fails the process, as the dev-keys check above does (review L2).
  try {
    await options.boot?.(container, { signal: shutdown.signal });
  } catch (error) {
    shutdown.abort();
    await container.close();
    throw error;
  }

  const byKind = new Map<string, AnyClass[]>();
  for (const binding of wiring.bindings ?? [])
    if (binding.kind !== undefined)
      byKind.set(binding.kind, [...(byKind.get(binding.kind) ?? []), binding.provide]);

  const tracer = container.has(Tracer) ? container.get(Tracer) : undefined;
  const { drainTimeoutSeconds } = container.has(HttpConfig)
    ? container.get(HttpConfig)
    : buildConfig(HttpConfig);
  // The trace carrier of each call, by its request container, which `guard` receives.
  const carriers = new WeakMap<object, TraceCarrier>();

  const inFlight = new Set<Promise<void>>();
  let draining: Promise<void> | undefined;
  let closing: Promise<void> | undefined;

  const handlers: ServerHandlers = {
    byKind,
    run(call) {
      if (draining !== undefined) return Promise.reject(AppDrainingError.create());
      const result = Promise.resolve().then(() => {
        const scoped = container.forRequest();
        if (tracer === undefined) return call(scoped);
        const carrier: TraceCarrier = {};
        carriers.set(scoped, carrier);
        return tracer.continueTrace(carrier, () => Promise.resolve().then(() => call(scoped)));
      });
      // A settled marker, so drain waits for the call without seeing its rejection.
      const settled = result.then(
        () => undefined,
        () => undefined,
      );
      inFlight.add(settled);
      void settled.then(() => inFlight.delete(settled));
      return result;
    },
    async guard(request, scoped) {
      // Array#sort is stable, so guards of equal order keep wiring order.
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      const guards = scoped.getAll(RequestGuard).sort((a, b) => a.order - b.order);
      for (const guard of guards) await guard.check(request);
      const carrier = carriers.get(scoped);
      if (carrier === undefined) return;
      const traceparent = request.headers.get("traceparent");
      const requestId = request.headers.get(EdgeHeader.RequestId);
      if (traceparent !== null) carrier.traceparent = traceparent;
      if (requestId !== null) carrier.requestId = requestId;
    },
  };

  const drain = (): Promise<void> =>
    (draining ??= (async () => {
      if (inFlight.size === 0) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<typeof DEADLINE>((resolve) => {
        timer = setTimeout(resolve, drainTimeoutSeconds * 1000, DEADLINE);
      });
      try {
        // `run` refuses new calls once `draining` is set, so the set only shrinks while this waits.
        while (inFlight.size > 0)
          if ((await Promise.race([Promise.all(inFlight), deadline])) === DEADLINE) {
            reporter.report(new DrainTimeoutError(inFlight.size, drainTimeoutSeconds));
            return;
          }
      } finally {
        clearTimeout(timer);
      }
    })());

  const onSignal = (): void => {
    close().then(
      () => process.exit(0),
      (error: unknown) => {
        reporter.report(error);
        process.exit(1);
      },
    );
  };

  const close = (): Promise<void> =>
    (closing ??= (async () => {
      for (const signal of STOP_SIGNALS) process.off(signal, onSignal);
      await drain();
      shutdown.abort();
      await container.close();
    })());

  for (const signal of STOP_SIGNALS) process.once(signal, onSignal);

  const ready = (): boolean => draining === undefined;
  // A Set, so an indicator both given and bound runs once.
  const indicators = [
    ...new Set([...(options.health ?? []), ...container.getAll(HealthIndicator)]),
  ];

  // One shared, cached readiness round for the public /readyz; the down names reach the reporter, never the body.
  const readiness = readinessOf(indicators, {
    onNotReady: (down) => reporter.report(new NotReadyError(down)),
  });

  return {
    key: wiring.member,
    hosted: true,
    ready,
    probe: (method, path) => answerProbe(method, path, { alive: ready, readiness }),
    drain,
    close,
    handlers,
  };
}

/**
 * The placeholder app of a member this process does not host: never ready, no probe, nothing to drain or close, and
 * every call refused, since the engine routes the member's calls to the process that hosts it.
 */
function unhostedApp(member: string): ServerApp {
  return {
    key: member,
    hosted: false,
    ready: () => false,
    probe: async () => undefined,
    drain: async () => undefined,
    close: async () => undefined,
    handlers: {
      byKind: new Map(),
      run: () => Promise.reject(ServiceNotHostedError.create()),
      guard: () => Promise.reject(ServiceNotHostedError.create()),
    },
  };
}
