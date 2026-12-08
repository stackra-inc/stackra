/**
 * Stackra file contract:
 * Purpose: `DataStep`, the apply step a plan line belongs to, in apply order (ADR 0544 decision 8).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 8.
 */
/** The apply step a line belongs to, in apply order. */
export type DataStep =
  | "settings"
  | "database"
  | "schema"
  | "extension"
  | "role"
  | "grant"
  | "credentials"
  | "hyperdrive";
