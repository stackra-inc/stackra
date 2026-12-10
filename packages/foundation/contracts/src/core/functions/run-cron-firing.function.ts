/**
 * Stackra file contract:
 * Purpose: `runCronFiring(tracer, name, work)`, how one cron firing runs on both targets (the Encore CronJob through
 *          `ServerHandlers.run`'s `firing` option, the Workers `scheduled` handler): it mints the firing's run id
 *          (`run_…`), runs `work` under it as the correlation id, and opens the firing's root span `cron <name>` with
 *          the run id, so every job the firing pushes carries the run id (`causedBy`) and the firing's `traceparent`,
 *          and each job's consumer span joins the firing's trace.
 * Boundary: never changes what `work` does or answers. With no tracer bound the work still runs under the run id. The
 *           run id is minted here, never read from the platform's event. The span's attributes are the firing's name
 *           and run id only.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b): trace context across every async hop); ADR 0148
 *                     (decision 6: cron); STA-3951.
 */
import { mintPublicId } from "#core/functions/mint-public-id.function";
import { withTelemetryContext } from "#core/functions/with-telemetry-context.function";
import type { Tracer } from "#core/ports/tracer.port";

/**
 * Runs one cron firing under a fresh run id and its root span.
 *
 * @param runId - the run id to use, when the host minted one already (the Workers invocation's); else one is minted.
 * @example
 * await runCronFiring(tracer, "billing-invoices-close", () => scheduler.fire(key));
 */
export function runCronFiring<T>(
  tracer: Tracer | undefined,
  name: string,
  work: () => Promise<T>,
  runId: string = mintPublicId("run"),
): Promise<T> {
  return withTelemetryContext({ correlationId: runId }, () =>
    tracer === undefined
      ? work()
      : tracer.span(`cron ${name}`, { cron: name, runId }, () => work()),
  );
}
