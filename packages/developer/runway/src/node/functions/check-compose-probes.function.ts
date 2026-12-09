/**
 * Stackra file contract:
 * Purpose: `checkComposeProbes(origins, options)`, the readiness check of a Compose deploy (STA-3273, plan A17): asks
 *          each origin for `GET /healthz` and `GET /readyz` over HTTP and reports `up` only when every answer is the
 *          one gen's probe routes give (`answerProbe` over the server app's `probe`): status 200, a JSON body whose
 *          `status` is `up` (healthz) or `ready` (readyz), and `cache-control: no-store`. The header tells the probe
 *          routes apart from any other route that might answer 200 on the path, so a pass proves the generated
 *          routes are served end to end, through the engine's gateway and the published port.
 * Boundary: reads over HTTP only, with a time limit per request; never throws for a failed check: a refused
 *           connection, a timeout, a wrong status, body or header is `down`, with every reason in `detail`. No origin
 *           at all is `down` too (no process serves the probe routes).
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3: verify reads, it does not change); ADR 0190 (health: `/healthz` is
 *                     liveness, `/readyz` readiness); ADR 0091 (amendment of 2026-12-05); STA-3273; STA-3274;
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import { providerFetch } from "#node/functions/provider-fetch.function";

/** The body `status` each probe route answers when the app is healthy. */
const EXPECTED: Readonly<Record<"/healthz" | "/readyz", string>> = Object.freeze({
  "/healthz": "up",
  "/readyz": "ready",
});

/** How long one probe request may take before it counts as down. */
const TIMEOUT_MS = 5000;

/** Why one probe answer is not the probe route's healthy answer, or undefined when it is. */
async function problemOf(
  fetcher: typeof fetch,
  origin: string,
  path: keyof typeof EXPECTED,
  timeoutMs: number,
): Promise<string | undefined> {
  let response: Response;
  try {
    response = await fetcher(`${origin}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    return `${origin}${path} did not answer (${(error as Error).message})`;
  }
  const text = await response.text().catch(() => "");
  if (response.status !== 200) return `${origin}${path} answered ${response.status}`;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return `${origin}${path} answered 200 with no JSON body, so it is not the probe route`;
  }
  const status = (body as { status?: unknown } | null)?.status;
  if (status !== EXPECTED[path])
    return `${origin}${path} answered status ${String(status)}, not ${EXPECTED[path]}`;
  if (!/\bno-store\b/.test(response.headers.get("cache-control") ?? ""))
    return `${origin}${path} answered without cache-control: no-store, so it is not the probe route`;
  return undefined;
}

/**
 * Whether every origin serves both probe routes healthy.
 *
 * @param origins - the probe owner's origins (`composeProbeOriginsOf`), one per replica.
 * @param options - the `fetch` to use (a test passes its own) and the time limit per request.
 * @example
 * await checkComposeProbes(["http://127.0.0.1:8080"]); // { status: "up" }
 */
export async function checkComposeProbes(
  origins: readonly string[],
  options: { readonly fetch?: typeof fetch; readonly timeoutMs?: number } = {},
): Promise<HealthReport> {
  if (origins.length === 0)
    return {
      status: HealthStatus.Down,
      detail:
        "no member serves the probe routes: export the build folder again so its facts name the probe owner",
    };
  const fetcher = options.fetch ?? providerFetch("runway.compose_probes");
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
  const problems: string[] = [];
  for (const origin of origins)
    for (const path of ["/healthz", "/readyz"] as const) {
      const problem = await problemOf(fetcher, origin, path, timeoutMs);
      if (problem !== undefined) problems.push(problem);
    }
  return problems.length === 0
    ? { status: HealthStatus.Up }
    : { status: HealthStatus.Down, detail: problems.join("; ") };
}
