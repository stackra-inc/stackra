/**
 * Stackra file contract:
 * Purpose: `PoolMode`, the PgBouncer pool modes a Figentra Data database may ask for (ADR 0544 decision 6):
 *          `transaction` by default, `session` only for a role that needs session state.
 * Boundary: an `Enum.of` value plus the type of the same name; rendered to Pigsty's `pool_mode` of the database.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616), ADR 0473 (decision 1 as amended), ADR 0231.
 */
import { Enum } from "@stackra/contracts";

/** One case per PgBouncer pool mode Runway allows. */
export const PoolMode = Enum.of({
  /** A server connection per transaction: the default, and the only mode that scales a shared cluster. */
  Transaction: "transaction",
  /** A server connection per client session: advisory locks, `LISTEN`, session settings. */
  Session: "session",
});

/** One of the codes above. */
export type PoolMode = Enum.Value<typeof PoolMode>;
