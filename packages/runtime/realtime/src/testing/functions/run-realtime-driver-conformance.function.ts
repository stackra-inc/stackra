/**
 * Stackra file contract:
 * Purpose: `runRealtimeDriverConformance(make, options?)`, the shared `RealtimeDriver` conformance suite of @stackra/realtime: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `realtime.delivers`: a broadcast reaches every subscriber of its channel and `publish` answers how many.
 *          - `realtime.channels-apart`: a broadcast never reaches a subscriber of another channel.
 *          - `realtime.closed`: a closed subscriber receives nothing more and is not counted.
 *          - `realtime.across-instances`: two driver instances over one backing store reach each other's subscribers (two isolates, one Durable Object).
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { RealtimeDriver } from "#contracts/index";
import type { RealtimeConformanceResult } from "#testing/types/realtime-conformance-result.type";

/**
 * Runs the suite on a fresh driver and a way to connect a test subscriber to a channel (a fake socket, a Miniflare WebSocket).
 *
 * @throws Error always, until lane `realtime` (STA-3397) fills it.
 * @example
 * const results = await runRealtimeDriverConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runRealtimeDriverConformance(
  _make: () => Promise<{
    readonly driver: RealtimeDriver;
    readonly connect: (
      channel: string,
    ) => Promise<{ readonly received: () => readonly unknown[]; readonly close: () => void }>;
  }>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<RealtimeConformanceResult[]> {
  throw new Error(
    "not implemented in contract: runRealtimeDriverConformance (STA-3397, lane realtime)",
  );
}
