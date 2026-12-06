/**
 * Stackra file contract:
 * Purpose: `runScheduleConformance(make, options?)`, the shared `ScheduleDriver` conformance suite of @stackra/scheduler: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases
 *          (`SCHEDULE_CONFORMANCE_CASES`, in this order):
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
 *           documents it cannot meet (with the reason in its own file contract): the memory driver skips
 *           `schedule.transaction`, since it keeps no transaction. `make` is called once per case; every case mints
 *           its own ids, scopes and keys, so `make` may hand back the same driver over one shared store.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { ScheduleDriver } from "#contracts/index";
import { SCHEDULE_CONFORMANCE_CASES } from "#testing/constants/schedule-conformance-cases.constant";
import type { ScheduleConformanceResult } from "#testing/types/schedule-conformance-result.type";

/**
 * Runs the suite, one driver from `make` per case.
 *
 * @param make - builds the driver under test; called once per case that runs.
 * @param options - `skip`: case ids this driver documents it cannot meet.
 * @returns each case that ran with the rules the driver missed, in run order.
 * @example
 * const results = await runScheduleConformance(() => new MemoryScheduleDriver(), { skip: ["schedule.transaction"] });
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runScheduleConformance(
  make: () => ScheduleDriver | Promise<ScheduleDriver>,
  options: { readonly skip?: readonly string[] } = {},
): Promise<ScheduleConformanceResult[]> {
  const results: ScheduleConformanceResult[] = [];
  for (const conformance of SCHEDULE_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    let mismatches: string[];
    try {
      // oxlint-disable-next-line no-await-in-loop -- one case after another, each on its own driver
      mismatches = await conformance.run(await make());
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
