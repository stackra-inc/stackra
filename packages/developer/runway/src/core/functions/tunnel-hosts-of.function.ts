/**
 * Stackra file contract:
 * Purpose: `tunnelHostsOf(runway, environment)`, the tunnel hostnames a root runway declares for one environment
 *          (`providers.cloudflare.tunnels.<name>.hostnames`, STA-3856), each with the declared zone it sits under
 *          (the longest zone name it ends with), the tunnel's name and id, and the ids the runway states as plain
 *          values (the zone's and the account's).
 * Boundary: pure. A hostname whose `environments` leaves this environment out is skipped. A zone or account given as a
 *           `ref:` value, or any value that is no Cloudflare id, is left absent for the run to resolve. The root schema
 *           already refused a hostname under no declared zone; one that slips past (a hand-built runway) is refused
 *           here with its path, never planned into the wrong zone.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { RootRunway } from "#core/types/root-runway.type";
import type { TunnelHost } from "#core/types/tunnel-host.type";

/** A Cloudflare zone or account id. */
const CLOUDFLARE_ID = /^[0-9a-f]{32}$/;

/** `value` when it is a plain Cloudflare id, else `undefined` (a `ref:`, a number, a flag). */
function idOf(value: unknown): string | undefined {
  const raw = typeof value === "object" && value !== null ? (value as { id?: unknown }).id : value;
  return typeof raw === "string" && CLOUDFLARE_ID.test(raw) ? raw : undefined;
}

/**
 * The tunnel hostnames of `environment`.
 *
 * @throws RunwayInvalidError when a hostname sits under no declared zone.
 * @example
 * tunnelHostsOf(root, "staging")[0];
 * // { hostname: "id.staging.figentra.com", zone: "figentra.com", zoneId: "c096…", tunnel: "ops-figentra",
 * //   tunnelId: "61de042f-…", accountId: "d861…", service: "http://zitadel:8080", originRequest: { http2Origin: true } }
 */
export function tunnelHostsOf(
  runway: {
    readonly providers?:
      | { readonly cloudflare?: NonNullable<RootRunway["providers"]>["cloudflare"] | undefined }
      | undefined;
  },
  environment: string,
): TunnelHost[] {
  const cloudflare = runway.providers?.cloudflare;
  const zones = Object.entries(cloudflare?.zones ?? {}).toSorted(([a], [b]) => b.length - a.length);
  const accountId = idOf(cloudflare?.accountId);
  const hosts: TunnelHost[] = [];
  const issues: { path: string; message: string }[] = [];
  for (const [tunnel, declared] of Object.entries(cloudflare?.tunnels ?? {}))
    for (const [index, entry] of declared.hostnames.entries()) {
      if (
        entry.environments !== undefined &&
        !(entry.environments as readonly string[]).includes(environment)
      )
        continue;
      const zone = zones.find(([name]) => entry.hostname.endsWith(`.${name}`));
      if (zone === undefined) {
        issues.push({
          path: `providers.cloudflare.tunnels.${tunnel}.hostnames.${index}.hostname`,
          message: `${entry.hostname} is under no zone in providers.cloudflare.zones`,
        });
        continue;
      }
      const zoneId = idOf(zone[1]);
      hosts.push({
        hostname: entry.hostname,
        zone: zone[0],
        ...(zoneId === undefined ? {} : { zoneId }),
        tunnel,
        tunnelId: declared.id,
        ...(accountId === undefined ? {} : { accountId }),
        service: entry.service,
        ...(entry.originRequest === undefined ? {} : { originRequest: entry.originRequest }),
      });
    }
  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);
  return hosts;
}
