/**
 * Stackra file contract:
 * Purpose: `DnsRunOptions`, what `runDns` takes (STA-3856): the action, the repository root (or the root runway already
 *          parsed, as the DNS stage of `runway up` has it), the environment, the owner's `--confirm` words for a
 *          production apply, where lines go, and the ports and environment a test or a caller swaps in.
 * Boundary: type only. Credentials are never options: the Cloudflare drivers read them by name from `env`.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import type { DnsRecords } from "#core/ports/dns-records.port";
import type { TunnelConfigs } from "#core/ports/tunnel-configs.port";
import type { RootRunway } from "#core/types/root-runway.type";
import type { DnsAction } from "#node/types/dns-action.type";

/** The options of one `runway dns` run. */
export interface DnsRunOptions {
  /** The action. */
  readonly action: DnsAction;

  /** The repository root: the folder of the root `runway.yaml`. */
  readonly root: string;

  /** The environment whose hostnames are planned or applied (`staging`). */
  readonly environment: string;

  /** The parsed root runway; read from `<root>/runway.yaml` when absent. */
  readonly runway?: RootRunway;

  /** The owner's confirmation; a production apply needs `<project>-production` (`deployConfirmation`). */
  readonly confirm?: string;

  /** Receives each printed line. */
  readonly log: (line: string) => void;

  /** The ports; the Cloudflare API drivers over `env` when absent. */
  readonly ports?: { readonly records: DnsRecords; readonly tunnels: TunnelConfigs };

  /** The job's environment (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_TOKEN_READ`). */
  readonly env?: Readonly<Record<string, string | undefined>>;
}
