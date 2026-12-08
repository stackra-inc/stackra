/**
 * Stackra file contract:
 * Purpose: `MaintenanceWindow`, a cluster's weekly window: day, start time, length and time zone.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** A weekly window. */
export interface MaintenanceWindow {
  readonly day: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  /** `HH:MM`, in `timeZone`. */
  readonly start: string;
  readonly minutes: number;
  readonly timeZone: string;
}
