/**
 * Stackra file contract:
 * Purpose: `createWorkerBundle`, the one-Worker form of a whole Stackra app (ADR 0542, amendment of 2026-12-08,
 *          STA-3622): the app router that serves every bundled service's `WorkerService` (the default export of each
 *          service's generated `.stackra/entry/worker.ts`) from one Worker script, as a Workers for Platforms dispatch
 *          namespace holds an app as one user Worker. HTTP, in order: the bundle's version route; its probes (alive
 *          once loaded; ready when every member answers its own ready probe); the platform tick route (a POST with the
 *          tick secret as bearer runs one Cron Trigger firing, for a host whose user Workers have no Cron Triggers);
 *          the member whose mount is the longest prefix of the path, with the mount stripped; the fallback (the front
 *          end); else the 404 envelope. Queues: a batch goes to the member that consumes its queue (the exact name, or
 *          the name under a per-environment prefix such as `staging-`). Crons: a firing runs on every member that
 *          lists the expression, one after another, each a step of its own. Service to service: a `fetch` of
 *          `https://<member>.<internalDomain>/…` (the base URL a sibling module's `clients.producers` entry names in
 *          bundle mode) is answered in process by that member's own `fetch`, with the calling invocation's bindings and
 *          `waitUntil`, so the call keeps its guards, its service token and its error envelope but leaves no network
 *          hop.
 * Boundary: the in-process calls work by wrapping `globalThis.fetch` once, when the bundle is created: the wrapper
 *           answers only hosts under the internal domain and hands every other request to the fetch it wrapped, which
 *           is the extension point `createTransport` reads on every send. The invocation a call belongs to is held in an
 *           `AsyncLocalStorage` (`node:async_hooks`, inside `nodejs_compat`), so concurrent invocations of one isolate
 *           never share bindings or `waitUntil`. A call to an internal host the bundle has no member for rejects with a
 *           `TypeError` (a configuration error, as an unresolvable URL is). Each member keeps its own boot, container,
 *           invocation scopes, version header and error answers: the bundle adds routing only. A tick whose secret is
 *           unset answers 404 (the route is off, fail closed); a wrong bearer answers 401 with no detail. The bundle's
 *           readiness names no member in its body; the down members reach the error reporter only (STA-3274).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1, 4 and 6, amendment of 2026-12-08); ADR 0140 (the error envelope);
 *                     ADR 0142 (transport through drivers); ADR 0173 (secrets by name); STA-3622.
 */
import { AsyncLocalStorage } from "node:async_hooks";

import { Enum, mintPublicId } from "@stackra/contracts";
import { ErrorKind } from "@stackra/errors";
import type { ErrorReporter } from "@stackra/errors/contracts";

import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { NotReadyError } from "#server/errors/not-ready.error";
import { correlationIdOf } from "#server/functions/correlation-id-of.function";
import { WORKER_BUNDLE_DEFAULTS } from "#worker/constants/worker-bundle-defaults.constant";
import { WORKER_SERVICE_DEFAULTS } from "#worker/constants/worker-service-defaults.constant";
import { WorkerHandlerMissingError } from "#worker/errors/worker-handler-missing.error";
import type { WorkerBundleMember } from "#worker/types/worker-bundle-member.type";
import type { WorkerBundleOptions } from "#worker/types/worker-bundle-options.type";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";
import type { WorkerService } from "#worker/types/worker-service.type";

/** The bindings and execution context of the invocation an in-process call belongs to. */
interface BundleInvocation {
  readonly env: unknown;
  readonly ctx: WorkerExecutionContext;
}

/** One member with its defaults filled. */
interface Mounted {
  readonly name: string;
  readonly service: WorkerService;
  readonly mount: string;
  readonly queues: readonly string[];
  readonly crons: readonly string[];
  readonly ready: string;
}

/** A member name: the host label of its in-process origin. */
const NAME = /^[a-z][a-z0-9-]*$/;

/** A mount: `/`, or slash-separated path segments with no trailing slash. */
const MOUNT = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;

/** A host suffix: dot-separated lower-case labels. */
const DOMAIN = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/;

/** A per-environment queue prefix Runway renders (`staging-`, `acme-staging-`), as `createWorkerService` reads one. */
const QUEUE_PREFIX = /^[a-z0-9][a-z0-9-]*-$/;

/** A bearer header: the scheme, then the token. */
const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Whether `left` equals `right`, comparing every character of the longer one so the time does not tell how much of a
 * guess matched (the lengths may differ in time; a secret's length is not the secret).
 */
function equalText(left: string, right: string): boolean {
  let difference = left.length === right.length ? 0 : 1;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1)
    difference |= (left.codePointAt(index) ?? 0) ^ (right.codePointAt(index) ?? 0);
  return difference === 0;
}

/** The raw bindings as a record; a runtime that hands none gives an empty one. */
function bindingsOf(raw: unknown): Readonly<Record<string, unknown>> {
  return typeof raw === "object" && raw !== null ? (raw as Readonly<Record<string, unknown>>) : {};
}

/** The version id the `version_metadata` binding holds, when it holds one. */
function versionOf(env: Readonly<Record<string, unknown>>, binding: string): string | undefined {
  const metadata = env[binding];
  const id =
    typeof metadata === "object" && metadata !== null
      ? (metadata as { readonly id?: unknown }).id
      : undefined;
  return typeof id === "string" && id !== "" ? id : undefined;
}

/** The ADR 0140 envelope of `kind` at its own status, naming no member; `retryable` overrides the kind's. */
function envelope(kind: ErrorKind, correlationId: string, retryable?: boolean): Response {
  const meta = Enum.meta(ErrorKind, kind);
  return Response.json(
    {
      code: kind,
      category: meta.category,
      retryable: retryable ?? meta.retryable,
      correlationId,
    },
    { status: meta.httpStatus },
  );
}

/** The members with their defaults, refusing a bad name, a duplicate name, a bad mount or a duplicate mount. */
function mountedOf(members: readonly WorkerBundleMember[]): readonly Mounted[] {
  if (members.length === 0) throw new TypeError("createWorkerBundle needs at least one member");
  const names = new Set<string>();
  const mounts = new Set<string>();
  return members.map((member) => {
    if (!NAME.test(member.name))
      throw new TypeError(
        `bundle member "${member.name}" is not a host label: use lower-case letters, digits and dashes`,
      );
    if (names.has(member.name))
      throw new TypeError(`bundle member "${member.name}" is listed twice`);
    if (!MOUNT.test(member.mount))
      throw new TypeError(
        `bundle member "${member.name}" has the mount "${member.mount}": use "/" or a path such as "/orders"`,
      );
    if (mounts.has(member.mount))
      throw new TypeError(`two bundle members share the mount "${member.mount}"`);
    names.add(member.name);
    mounts.add(member.mount);
    return {
      name: member.name,
      service: member.service,
      mount: member.mount,
      queues: member.queues ?? [],
      crons: member.crons ?? [],
      ready: member.probes?.ready ?? WORKER_SERVICE_DEFAULTS.probes.ready,
    };
  });
}

/** The member mounted under the longest prefix of `path`, and the path it sees with the mount stripped. */
function routeOf(
  members: readonly Mounted[],
  path: string,
): { readonly member: Mounted; readonly path: string } | undefined {
  let best: Mounted | undefined;
  for (const member of members) {
    const matches =
      member.mount === "/" || path === member.mount || path.startsWith(`${member.mount}/`);
    if (matches && (best === undefined || member.mount.length > best.mount.length)) best = member;
  }
  if (best === undefined) return undefined;
  if (best.mount === "/") return { member: best, path };
  const rest = path.slice(best.mount.length);
  return { member: best, path: rest === "" ? "/" : rest };
}

/** The member that consumes `queue`: the exact name first, else the longest name under a per-environment prefix. */
function consumerOf(members: readonly Mounted[], queue: string): Mounted | undefined {
  let best: { readonly member: Mounted; readonly name: string } | undefined;
  for (const member of members)
    for (const name of member.queues) {
      if (name === queue) return member;
      if (!queue.endsWith(name) || !QUEUE_PREFIX.test(queue.slice(0, queue.length - name.length)))
        continue;
      if (best === undefined || name.length > best.name.length) best = { member, name };
    }
  return best?.member;
}

/**
 * The one-Worker app bundle of `options.members`.
 *
 * @param options - the bundled services, their in-process domain, the bundle's probes and version proof, the tick
 *                  route and the fallback.
 * @throws TypeError when no member is given, a name is not a host label or is listed twice, a mount is malformed or
 *         shared, or the internal domain is not a host suffix.
 * @example
 * // `orders` and `billing`: the default exports of each service's generated `.stackra/entry/worker.ts`, imported
 * // by the bundle entry Runway writes (`renderWorkerBundleEntry`).
 * export default createWorkerBundle({
 *   members: [
 *     { name: "orders", service: orders, mount: "/orders", queues: ["orders-jobs"], crons: ["* * * * *"] },
 *     { name: "billing", service: billing, mount: "/billing", crons: ["* * * * *"] },
 *   ],
 *   tick: { route: "/-/tick", secret: "STACKRA_TICK_KEY" },
 * });
 * // In billing, `clients.producers.orders: https://orders.stackra.internal` makes its calls to orders in process.
 */
export function createWorkerBundle(options: WorkerBundleOptions): WorkerService {
  const members = mountedOf(options.members);
  const byName = new Map(members.map((member) => [member.name, member]));
  const domain = options.internalDomain ?? WORKER_BUNDLE_DEFAULTS.internalDomain;
  if (!DOMAIN.test(domain))
    throw new TypeError(`the bundle's internal domain "${domain}" is not a host suffix`);
  const suffix = `.${domain}`;
  const version = options.version ?? WORKER_SERVICE_DEFAULTS.version;
  const probes = options.probes ?? WORKER_SERVICE_DEFAULTS.probes;
  const reporter: ErrorReporter = new ConsoleErrorReporterDriver();
  const current = new AsyncLocalStorage<BundleInvocation>();

  /** The context a member's in-process call runs with: the calling invocation's `waitUntil`. */
  const innerContext = (outer: WorkerExecutionContext | undefined): WorkerExecutionContext => ({
    waitUntil: (promise) => {
      if (outer !== undefined) outer.waitUntil(promise);
      // Outside an invocation nothing keeps the isolate alive: the work still runs, and its rejection is not lost.
      else promise.catch((error: unknown) => reporter.report(error));
    },
    passThroughOnException: () => {
      // an in-process call has no origin to fall through to
    },
    props: undefined,
  });

  // The in-process calls: the wrapper answers internal hosts and hands every other request to the fetch it wrapped.
  const wrapped = globalThis.fetch;
  const inProcess = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const host = new URL(request.url).hostname;
    if (!host.endsWith(suffix)) return wrapped(request);
    const name = host.slice(0, -suffix.length);
    const member = byName.get(name);
    if (member === undefined)
      throw new TypeError(
        `${host} names no service of this bundle: point clients.producers at https://<member>${suffix}`,
      );
    const invocation = current.getStore();
    return member.service.fetch(request, invocation?.env ?? {}, innerContext(invocation?.ctx));
  };
  globalThis.fetch = inProcess as typeof globalThis.fetch;

  /** Runs one firing on every member that lists its expression, each a step of its own; throws once all ran. */
  const runCron = async (
    controller: WorkerScheduledController,
    env: unknown,
    ctx: WorkerExecutionContext,
    correlationId: string,
  ): Promise<number> => {
    const runs = members.filter((member) => member.crons.includes(controller.cron));
    if (runs.length === 0) {
      controller.noRetry();
      reporter.report(new WorkerHandlerMissingError("cron", controller.cron), { correlationId });
      return 0;
    }
    const failures: unknown[] = [];
    for (const member of runs)
      try {
        await member.service.scheduled(controller, env, ctx);
      } catch (error) {
        // the member reported it; the next member still runs
        failures.push(error);
      }
    if (failures.length === 1) throw failures[0];
    if (failures.length > 1)
      throw new AggregateError(
        failures,
        `${failures.length} bundled services failed the Cron Trigger ${controller.cron}`,
      );
    return runs.length;
  };

  /** Whether every member answers its own ready probe 2xx, in process; the down names reach the reporter only. */
  const ready = async (env: unknown, ctx: WorkerExecutionContext): Promise<boolean> => {
    const answers = await Promise.all(
      members.map(async (member) => {
        try {
          const answer = await member.service.fetch(
            new Request(`https://${member.name}${suffix}${member.ready}`),
            env,
            innerContext(ctx),
          );
          return answer.ok ? undefined : member.name;
        } catch {
          return member.name;
        }
      }),
    );
    const down = answers.filter((name): name is string => name !== undefined);
    if (down.length > 0) reporter.report(new NotReadyError(down));
    return down.length === 0;
  };

  /** The platform tick: a POST with the tick secret as bearer and a JSON body naming the firing's expression. */
  const tick = async (
    request: Request,
    env: Readonly<Record<string, unknown>>,
    ctx: WorkerExecutionContext,
    correlationId: string,
  ): Promise<Response> => {
    const expected = options.tick === undefined ? undefined : env[options.tick.secret];
    // An unset secret turns the route off: a bundle never answers a tick nobody can prove.
    if (typeof expected !== "string" || expected === "")
      return envelope(ErrorKind.NotFound, correlationId);
    if (request.method.toUpperCase() !== "POST")
      return Response.json(
        { code: "method_not_allowed", category: "validation", retryable: false, correlationId },
        { status: 405, headers: { allow: "POST" } },
      );
    const token = BEARER.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
    if (!equalText(token, expected)) return envelope(ErrorKind.Unauthenticated, correlationId);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }
    const fields =
      typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const cron = fields["cron"];
    const scheduled = fields["scheduledTime"];
    if (typeof cron !== "string" || cron === "")
      return envelope(ErrorKind.Validation, correlationId);
    let retry = true;
    const controller: WorkerScheduledController = {
      cron,
      scheduledTime: typeof scheduled === "number" ? scheduled : Date.now(),
      noRetry: () => {
        retry = false;
      },
    };
    try {
      const ran = await runCron(controller, env, ctx, correlationId);
      return ran === 0
        ? envelope(ErrorKind.NotFound, correlationId)
        : Response.json({ cron, ran }, { headers: { "cache-control": "no-store" } });
    } catch {
      // The members reported their failures; the host learns only whether a retry may help.
      return envelope(ErrorKind.Internal, correlationId, retry);
    }
  };

  /** The answer of one public request. */
  const serve = async (
    request: Request,
    env: Readonly<Record<string, unknown>>,
    ctx: WorkerExecutionContext,
    correlationId: string,
  ): Promise<Response> => {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    if (method === "GET" && url.pathname === version.route)
      return Response.json(
        { version: versionOf(env, version.binding) ?? null },
        { headers: { "cache-control": "no-store" } },
      );
    if (method === "GET" && url.pathname === probes.health)
      return Response.json({ status: "up" }, { headers: { "cache-control": "no-store" } });
    if (method === "GET" && url.pathname === probes.ready) {
      const up = await ready(env, ctx);
      return Response.json(
        { status: up ? "ready" : "not_ready" },
        { status: up ? 200 : 503, headers: { "cache-control": "no-store" } },
      );
    }
    if (options.tick !== undefined && url.pathname === options.tick.route)
      return tick(request, env, ctx, correlationId);
    const routed = routeOf(members, url.pathname);
    if (routed !== undefined) {
      const inner = new URL(url);
      inner.pathname = routed.path;
      return routed.member.service.fetch(new Request(inner, request), env, ctx);
    }
    if (options.fallback !== undefined) return options.fallback(request, env, ctx);
    return envelope(ErrorKind.NotFound, correlationId);
  };

  return {
    async fetch(request, raw, ctx): Promise<Response> {
      const env = bindingsOf(raw);
      const correlationId = correlationIdOf(request, request.headers.get("cf-ray") ?? undefined);
      return current.run({ env: raw, ctx }, async () => {
        try {
          return await serve(request, env, ctx, correlationId);
        } catch (error) {
          reporter.report(error, { correlationId });
          return envelope(ErrorKind.Internal, correlationId);
        }
      });
    },

    async queue(batch, raw, ctx): Promise<void> {
      const member = consumerOf(members, batch.queue);
      if (member === undefined) {
        reporter.report(new WorkerHandlerMissingError("queue", batch.queue), {
          correlationId: mintPublicId("req"),
        });
        batch.retryAll();
        return;
      }
      await current.run({ env: raw, ctx }, () => member.service.queue(batch, raw, ctx));
    },

    async scheduled(controller, raw, ctx): Promise<void> {
      await current.run({ env: raw, ctx }, () =>
        runCron(controller, raw, ctx, mintPublicId("req")),
      );
    },
  };
}
