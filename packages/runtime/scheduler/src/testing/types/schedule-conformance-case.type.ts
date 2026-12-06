/**
 * Stackra file contract:
 * Purpose: `ScheduleConformanceCase`, one rule of the `ScheduleDriver` port as a runnable case of
 *          `runScheduleConformance`: its stable id and the check that returns what a driver missed.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { ScheduleDriver } from "#contracts/index";

/** One runnable rule. */
export interface ScheduleConformanceCase {
  /** Stable id, `schedule.<rule>`. */
  readonly id: string;

  /** Runs the rule on `driver` and returns each rule it missed, in words. */
  readonly run: (driver: ScheduleDriver) => Promise<string[]>;
}
