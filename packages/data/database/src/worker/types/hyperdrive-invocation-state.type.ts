/**
 * Stackra file contract:
 * Purpose: `HyperdriveInvocationState`, what one Worker invocation holds while its work runs on the Hyperdrive
 *          database: its own Kysely driver (over a pg pool of at most `database.hyperdrive.connections` connections,
 *          opened from the binding's connection string) and its own connection gate.
 * Boundary: a type only. One per invocation, carried in `HYPERDRIVE_INVOCATION` and never shared: Workers refuse an I/O
 *           object another invocation opened, so nothing here outlives the invocation that made it.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0473 (the 2026-11-26 note: the gate).
 */
import type { ConnectionGate } from "#core/values/connection-gate.value";
import type { KyselyDriver } from "#worker/types/kysely-driver.type";

/** The connections of one invocation. */
export interface HyperdriveInvocationState {
  /** The driver every query of this invocation acquires its connection from. */
  readonly driver: KyselyDriver;

  /** The admission of this invocation's transactions by depth, so a `requiresNew` chain always finishes. */
  readonly gate: ConnectionGate;
}
