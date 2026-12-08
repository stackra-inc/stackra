/**
 * Stackra file contract:
 * Purpose: `SettingChange`, one server parameter to change and whether it waits for a restart.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One server parameter change. */
export interface SettingChange {
  /** The Postgres parameter name. */
  readonly name: string;
  /** The live value, when known. */
  readonly from?: string;
  /** The value the parameter is set to. */
  readonly to: string;
  /** Whether the change takes effect on a reload or needs a restart. */
  readonly context: "reload" | "restart";
}
