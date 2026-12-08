/**
 * Stackra file contract:
 * Purpose: `DataLive`, the live side of a plan, as the ports read it: the cluster's state, each database's state by
 *          live name, each Hyperdrive configuration by name, and the restart context `pg_settings` reports.
 * Boundary: type only; no value in it is a secret (the ports never read one back).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616).
 */
import type { ClusterState } from "#core/types/cluster-state.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { HyperdriveState } from "#core/types/hyperdrive-state.type";

/** The live side of a plan; a missing key reads as "does not exist". */
export interface DataLive {
  /** Absent when the cluster could not be read: settings are then planned as changes from unknown. */
  readonly cluster?: ClusterState;
  /** Each live database by resource name; a missing key means it does not exist. */
  readonly databases: Readonly<Record<string, DatabaseState>>;
  /** Each live Hyperdrive configuration by name, or null when it does not exist. */
  readonly hyperdrive: Readonly<Record<string, HyperdriveState | null>>;
  /** `pg_settings.context` folded to reload or restart; wins over `DATA_SERVER_PARAMETERS`. */
  readonly settingContexts?: Readonly<Record<string, "reload" | "restart">>;
}
