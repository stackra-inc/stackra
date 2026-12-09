/**
 * Stackra file contract:
 * Purpose: unit tests of `createTestbedDeps().publicIp`: it answers the address the lookup service returns (a bare
 *          IPv4 text), `undefined` for an answer that is not one, and `undefined`, never a hang or a throw, when the
 *          service does not answer within `CLI_OUTBOUND_TIMEOUTS.publicIpLookup` (5 s).
 * Boundary: test only; a stubbed global fetch and fake timers, so nothing leaves the process and no real second passes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0484 (the testbed); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CLI_OUTBOUND_TIMEOUTS } from "#node/constants/cli-outbound-timeouts.constant";
import { createTestbedDeps } from "#node/functions/create-testbed-deps.function";
import type { CliIo } from "#node/types/cli-io.type";

/** Output nobody reads: `publicIp` writes nothing. */
const IO: CliIo = { out: () => {}, err: () => {}, inherit: false };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createTestbedDeps().publicIp", () => {
  it("answers the address the lookup returns, and undefined for anything else", async () => {
    const answers = ["203.0.113.7\n", "<html>blocked</html>"];
    vi.stubGlobal("fetch", async () => new Response(answers.shift()));
    const deps = createTestbedDeps("/m", IO);
    expect(await deps.publicIp()).toBe("203.0.113.7");
    expect(await deps.publicIp()).toBeUndefined();
  });

  it("answers undefined when the lookup never answers, after the configured 5 s", async () => {
    vi.useFakeTimers();
    // A hanging upstream: it settles only when the request's signal aborts.
    const fetcher = vi.fn(
      (request: Request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal.addEventListener("abort", () => {
            reject(request.signal.reason);
          });
        }),
    );
    vi.stubGlobal("fetch", fetcher);
    const pending = createTestbedDeps("/m", IO).publicIp();
    // Two attempts (a GET is safe to repeat), each given the full timeout, with the backoff between them.
    await vi.advanceTimersByTimeAsync(
      Duration.toMilliseconds(CLI_OUTBOUND_TIMEOUTS.publicIpLookup) * 2 + 10_000,
    );
    expect(await pending).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
