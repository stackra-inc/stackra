/**
 * Stackra file contract:
 * Purpose: `answerProbe`, the health routes of the server app: `GET /healthz` (liveness: 200 `{"status":"up"}` until
 *          a drain starts, then 503 `{"status":"draining"}`) and `GET /readyz` (readiness: 200 `{"status":"ready"}`
 *          when alive and no health indicator is down, else 503 `{"status":"not_ready"}`). The readiness round comes
 *          from `state.readiness` (`readinessOf`: single-flight, cached for `READINESS_CACHE_MS`).
 * Boundary: no HTTP of its own; the generated endpoint hands the method and path here. Both routes are public, so the
 *           body never names a dependency or says which one is down: those names go to the error reporter only
 *           (`NotReadyError`, reported by `createApp`). A caller needs the status code alone (runway's verify reads
 *           only `response.ok`). Any other route answers `undefined`.
 * Runtime: node
 * Governing contract: registry gap R-27 (owner decision 23); ADR 0295 (decision 8); ADR 0184; STA-3274 (review
 *                     MEDIUM-1: a bare public readiness body).
 */
import type { ProbeAnswer } from "#server/types/probe-answer.type";

/**
 * Answers a health route, or `undefined` for any other.
 *
 * @param method - the request method; only `GET` is answered.
 * @param path - `/healthz` or `/readyz`; any other path answers `undefined`.
 * @param state - `alive`: false once a drain starts; `readiness`: the down indicators' names, from `readinessOf`.
 * @example
 * const answer = await answerProbe("GET", "/readyz", { alive: app.ready, readiness });
 */
export async function answerProbe(
  method: string,
  path: string,
  state: {
    readonly alive: () => boolean;
    readonly readiness: () => Promise<{ readonly down: readonly string[] }>;
  },
): Promise<ProbeAnswer | undefined> {
  if (method !== "GET") return undefined;
  if (path === "/healthz") {
    return state.alive()
      ? { status: 200, body: { status: "up" } }
      : { status: 503, body: { status: "draining" } };
  }
  if (path !== "/readyz") return undefined;
  // A draining app is not ready, whatever its dependencies say; no round runs for it.
  if (!state.alive()) return { status: 503, body: { status: "not_ready" } };
  const { down } = await state.readiness();
  return down.length === 0
    ? { status: 200, body: { status: "ready" } }
    : { status: 503, body: { status: "not_ready" } };
}
