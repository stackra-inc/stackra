/**
 * Stackra file contract:
 * Purpose: `runScheduleConformance(make, options?)`, the shared `ScheduleDriver` conformance suite of @stackra/scheduler: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `schedule.add-list`: an added schedule is listed in its scope and loads by id.
 *          - `schedule.scope-apart`: a scope never lists or removes another scope's schedule.
 *          - `schedule.fire-once`: `recordFire` answers true once per key and slot, false on every repeat, also from two callers at once.
 *          - `schedule.forget-fires`: `forgetFires` lets a key fire again only for slots after the forgotten ones.
 *          - `schedule.watermarks`: `advance` moves a key's watermark forward only, and `watermarks` reads it back.
 *          - `schedule.claim`: `claim` answers every stored schedule of every owner with its owner id, for the minute tick.
 *          - `schedule.transaction`: work in `transaction` that throws leaves no fire and no watermark behind.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { ScheduleDriver } from "#contracts/index";
import type { ScheduleConformanceResult } from "#testing/types/schedule-conformance-result.type";

/**
 * Runs the suite on a fresh driver over an empty store.
 *
 * @throws Error always, until lane `scheduler` (STA-3397) fills it.
 * @example
 * const results = await runScheduleConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runScheduleConformance(
  _make: () => ScheduleDriver | Promise<ScheduleDriver>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<ScheduleConformanceResult[]> {
  throw new Error("not implemented in contract: runScheduleConformance (STA-3397, lane scheduler)");
}
