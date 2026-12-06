/**
 * Stackra file contract:
 * Purpose: `runRealtimeDriverConformance(make, options?)`, the shared `RealtimeDriver` conformance suite of
 *          @stackra/realtime: every driver of the port runs it, on the engine target and on the Workers target
 *          (ADR 0542 conformance plan). The cases (`REALTIME_CONFORMANCE_CASES`):
 *          - `realtime.delivers`: a broadcast reaches every subscriber of its channel and `publish` answers how many.
 *          - `realtime.channels-apart`: a broadcast never reaches a subscriber of another channel.
 *          - `realtime.closed`: a closed subscriber receives nothing more and is not counted.
 *          - `realtime.across-instances`: two driver instances over one backing store reach each other's subscribers
 *            (two isolates, one Durable Object).
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Workers driver over
 *           an in-memory Durable Object fake in the unit tier and through Miniflare in the `worker` tier. `make` gives
 *           a fresh subject per case; its `connect` subscribes a session holding `REALTIME_CONFORMANCE_PERMISSION`. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract); `timeoutMs` (default 1000) and
 *           `quietMs` (default 20) tune the waits for an asynchronous transport.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import { REALTIME_CONFORMANCE_CASES } from "#testing/constants/realtime-conformance-cases.constant";
import type { RealtimeConformanceResult } from "#testing/types/realtime-conformance-result.type";
import type { RealtimeConformanceSubject } from "#testing/types/realtime-conformance-subject.type";

/**
 * Runs the suite on a fresh subject per case.
 *
 * @example
 * const results = await runRealtimeDriverConformance(async () => ({ driver, connect, sibling }));
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runRealtimeDriverConformance(
  make: () => Promise<RealtimeConformanceSubject>,
  options: {
    readonly skip?: readonly string[];
    readonly timeoutMs?: number;
    readonly quietMs?: number;
  } = {},
): Promise<RealtimeConformanceResult[]> {
  const timing = { timeoutMs: options.timeoutMs ?? 1000, quietMs: options.quietMs ?? 20 };
  const results: RealtimeConformanceResult[] = [];
  for (const conformance of REALTIME_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    let mismatches: string[];
    try {
      mismatches = await conformance.run(await make(), timing);
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
