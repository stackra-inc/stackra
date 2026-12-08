/**
 * Stackra file contract:
 * Purpose: `SettingChange`, one server parameter to change and whether it waits for a restart.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One server parameter change. */
export interface SettingChange {
  readonly name: string;
  /** The live value, when known. */
  readonly from?: string;
  readonly to: string;
  readonly context: "reload" | "restart";
}
