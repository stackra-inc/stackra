/**
 * Stackra file contract:
 * Purpose: `smokeUpStage(deps)`, the `smoke` stage of `runway up` (STA-3856): proves the product answers through its
 *          API gateway by calling the gateway's own probes (`/healthz`, `/readyz`, `WORKER_GATEWAY.reserved`) on each
 *          API host of the environment (`workersDnsRecordsOf`, source `gateway`). The readiness probe aggregates every
 *          private service's, so one green `/readyz` means each service behind the gateway is up. A fresh Custom Domain
 *          can take a short while to get its certificate, so each probe is asked up to `smokeAttempts` times.
 *          - plan: the URLs it will call;
 *          - apply: calls them; any non-2xx after the last attempt fails the stage, naming the URL and status;
 *          - verify: nothing more to read.
 *          An environment with no API host is `skipped`: there is nothing public to smoke.
 * Boundary: GETs with no credential; only the status is kept. The deeper subjects (web surfaces, sign-in) stay with
 *           `stackra smoke`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0542 (amendment of 2026-12-09: one API host per product); STA-3827.
 */
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { workersDnsRecordsOf } from "#core/functions/workers-dns-records-of.function";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import type { RunwayUpStageDeps } from "#node/types/runway-up-stage-deps.type";

/** The probe paths the gateway answers itself. */
const PROBES = WORKER_GATEWAY.reserved.filter((path) => path === "/healthz" || path === "/readyz");

/** The URLs of the context's API hosts. */
function urlsOf({ runway, environment }: RunwayUpContext): string[] {
  return workersDnsRecordsOf(runway, environment)
    .filter(({ source }) => source === "gateway")
    .flatMap(({ name }) => PROBES.map((path) => `https://${name}${path}`));
}

/** Whether `status` is a 2xx. */
const ok = (status: number): boolean => status >= 200 && status < 300;

/**
 * The smoke stage.
 *
 * @example
 * await smokeUpStage(deps).plan(context); // ["https://api.os.staging.figentra.com/healthz", "…/readyz"]
 */
export function smokeUpStage(
  deps: Pick<RunwayUpStageDeps, "probe" | "smokeAttempts" | "sleep">,
): RunwayUpStage {
  const attempts = Math.max(1, deps.smokeAttempts ?? 5);
  const sleep =
    deps.sleep ??
    ((ms: number) =>
      new Promise<void>((done) => {
        setTimeout(done, ms);
      }));
  return {
    name: "smoke",
    title: "the gateway's probes over the API host",
    available: true,
    plan: async (context) => urlsOf(context),
    async apply(context) {
      const urls = urlsOf(context);
      if (urls.length === 0)
        return {
          status: "skipped",
          detail: "no API host in this environment (gateway customDomains)",
        };
      const failures: string[] = [];
      for (const url of urls) {
        let status = 0;
        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          status = await deps.probe.status(url);
          if (ok(status)) break;
          if (attempt < attempts) await sleep(6000);
        }
        context.log(`  ${url} → ${status === 0 ? "no answer" : status}`);
        if (!ok(status)) failures.push(`${url} → ${status === 0 ? "no answer" : status}`);
      }
      return failures.length === 0
        ? { status: "done", detail: `${urls.length} probe(s) answered 2xx`, names: urls }
        : { status: "failed", detail: failures.join("; ") };
    },
    verify: async () => ({ status: "done", detail: "" }),
  };
}
