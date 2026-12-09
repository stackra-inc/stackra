/**
 * Stackra file contract:
 * Purpose: `workersDnsRecordsOf(runway, environment)`, the Workers Custom Domains a product's Workers target serves in
 *          one environment, as DNS records the `runway up` DNS stage (STA-3856) plans for the owner and the smoke stage
 *          calls: the API gateway's hosts first (`gateway.environments.<env>.customDomains` over the gateway's and the
 *          target's own layers, source `gateway`), then each member's own hosts (a public Worker or a web member,
 *          source `member <key>`), each pointed at the Worker that serves it.
 * Boundary: pure. A runway with no `targets.cloudflare-workers` block has no record, and a disabled gateway has no
 *           host; a block that does not parse is refused with its issues, so a typo never reads as "no host". Host
 *           names only.
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0542 (amendment of 2026-12-09: one API host per product); ADR 0519.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { gatewayWorkerNameOf } from "#core/functions/gateway-worker-name-of.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import { workerSettingsOf } from "#core/functions/worker-settings-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayUpDnsRecord } from "#core/types/runway-up-dns-record.type";

/** The settings layers `workerSettingsOf` reads. */
type Layers = Parameters<typeof workerSettingsOf>[0];

/**
 * The Workers Custom Domains of `environment`.
 *
 * @throws RunwayInvalidError when `targets.cloudflare-workers` does not parse, naming each issue's path.
 * @example
 * workersDnsRecordsOf(root, "staging")[0];
 * // { type: "WORKER", name: "api.os.staging.figentra.com", target: "os-gateway-staging", proxied: true, source: "gateway" }
 */
export function workersDnsRecordsOf(runway: RootRunway, environment: string): RunwayUpDnsRecord[] {
  const block = (runway.targets as Record<string, unknown> | undefined)?.["cloudflare-workers"];
  if (block === undefined) return [];
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(block);
  if (!parsed.success)
    throw new RunwayInvalidError(
      "runway.yaml",
      parsed.error.issues.map((issue) => ({
        path: ["targets", "cloudflare-workers", ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  const settings = parsed.data;
  const records: RunwayUpDnsRecord[] = [];
  if (settings.gateway.enabled) {
    // The gateway's layers are the target's own, then its block, then its environment's entry, as the provider reads.
    const layers = {
      ...settings,
      members: { [WORKER_GATEWAY.key]: settings.gateway },
    } as unknown as Layers;
    const worker = gatewayWorkerNameOf(settings, environment);
    for (const host of workerSettingsOf(layers, WORKER_GATEWAY.key, environment).customDomains ??
      [])
      records.push({
        type: "WORKER",
        name: host,
        target: worker,
        proxied: true,
        source: "gateway",
      });
  }
  for (const [key, member] of Object.entries(settings.members)) {
    const hosts =
      workerSettingsOf(settings as unknown as Layers, key, environment).customDomains ?? [];
    if (hosts.length === 0) continue;
    // A generated service is named by its template; any other member is its key's Worker.
    const worker =
      member.service === undefined ? key : workerNameOf(member.service.name, key, environment);
    for (const host of hosts)
      records.push({
        type: "WORKER",
        name: host,
        target: worker,
        proxied: true,
        source: `member ${key}`,
      });
  }
  return records;
}
