/**
 * Stackra file contract:
 * Purpose: `createApp` of the Worker target: returns the `WorkerApp` whose `fetch` validates the server env, boots the
 *          container from the generated wiring once per isolate (from the first request's bindings, the only place a
 *          Worker sees them), loads the request's session into its request container (`ctx.session`,
 *          `ctx.identity`), fills the router's typed context through the member's factory and runs the React Router
 *          server build.
 * Boundary: a throw anywhere in `fetch` (a bad env, a failed boot, a render error the router did not handle) is
 *           reported once and answered with the static crash page: 500, `text/html`, `no-store`. Nothing a request
 *           sends can crash the isolate. A failed boot is retried by the next request, not cached. The router runs in
 *           production mode, so an error's stack never reaches a response. The session belongs to the request
 *           container, so the member's context factory must hand that container to the routes. React Router (an
 *           optional peer) is loaded by the first request (`await import` inside the `try`), never at module load:
 *           `@stackra/app/worker` is also the import of every Workers service's generated entry
 *           (`createWorkerService`), and a service declares no React Router. A static import made wrangler's bundler
 *           refuse every such service ("Could not resolve react-router", STA-3765); an import inside a `try` is one
 *           the bundler leaves external when it cannot resolve it. A web app that calls `createApp` has React Router
 *           installed, so its bundler resolves and bundles it as before.
 * Runtime: worker
 * Governing contract: ADR 0295 (decisions 7 and 8); ADR 0297 (web runtime on Workers); ADR 0232 (decision 8);
 *                     ADR 0457 (session on RouteServices).
 */
import type { Wiring } from "@stackra/container";
import { reportOnce } from "@stackra/errors";
import type { ErrorReporter } from "@stackra/errors/contracts";
import { contributeRouteContext } from "@stackra/navigation";
import type * as ReactRouter from "react-router";

import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";
import { bootApp } from "#core/functions/boot-app.function";
import { loadRouteSession } from "#core/functions/load-route-session.function";
import { routeSessionPart } from "#core/functions/route-session-part.function";
import type { AppSections } from "#core/types/app-sections.type";
import type { BootedApp } from "#core/types/booted-app.type";
import type { WorkerApp } from "#worker/types/worker-app.type";
import type { WorkerAppOptions } from "#worker/types/worker-app-options.type";

/**
 * The Worker app of `wiring`.
 *
 * @example
 * export const app = await createApp(wiring, {
 *   env: serverEnv,
 *   build: () => import("virtual:react-router/server-build"),
 *   context: routerContext,
 *   crashPage: CRASH_PAGE,
 * });
 */
export function createApp<E>(
  wiring: Wiring & AppSections,
  options: WorkerAppOptions<E>,
): Promise<WorkerApp> {
  // Made by the first request that reaches the router (see Boundary): one handler per isolate, like the boot.
  let handle: ReturnType<typeof ReactRouter.createRequestHandler> | undefined;
  contributeRouteContext(routeSessionPart);
  const fallback: ErrorReporter = new ConsoleErrorReporterDriver();
  let booting: Promise<BootedApp> | undefined;

  /** The booted app of this isolate; a rejected boot is forgotten so the next request retries it. */
  const boot = (bindings: Readonly<Record<string, unknown>>): Promise<BootedApp> =>
    (booting ??= bootApp(wiring, { env: bindings }).catch((error: unknown) => {
      booting = undefined;
      throw error;
    }));

  const app: WorkerApp = {
    async fetch(request, raw, ctx) {
      let reporter = fallback;
      try {
        const env = options.env(raw);
        const booted = await boot((raw ?? {}) as Readonly<Record<string, unknown>>);
        reporter = booted.reporter;
        const container = booted.container.forRequest();
        await loadRouteSession(container);
        const context = options.context({ request, env, ctx, container, reporter });
        // Directly awaited inside the `try`, so a Workers bundler that cannot resolve it leaves it external instead of
        // refusing the bundle; the runtime caches the module, so later requests pay nothing.
        const router = await import("react-router");
        handle ??= router.createRequestHandler(options.build);
        return await handle(request, context);
      } catch (error) {
        // once: a loader that reported through the route adapters is not reported again (STA-3953)
        reportOnce(reporter, error);
        return new Response(options.crashPage, {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
        });
      }
    },
  };
  return Promise.resolve(app);
}
