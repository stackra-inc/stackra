/**
 * Stackra file contract:
 * Purpose: unit tests of `providerFetch` and the provider timeouts: a provider that never answers is
 *          `request_timed_out` at exactly the configured time (30 s by default, the caller's own value when given);
 *          the caller's `redirect` and headers reach the request; and `RunwayConfig`'s `providerTimeout` (30 s) and
 *          `uploadTimeout` (60 s) default the same in the options class and the shipped schema, refuse a zero or an
 *          over-long duration, and are the values `PROVIDER_TIMEOUTS` carries.
 * Boundary: test only; a stubbed global fetch and fake timers, so nothing leaves the process and no real second passes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RunwayConfig$ } from "#core/constants/runway-config-schema.constant";
import { RunwayOptions } from "#core/schemas/runway-options.schema";
import { PROVIDER_TIMEOUTS } from "#node/constants/provider-timeouts.constant";
import { providerFetch } from "#node/functions/provider-fetch.function";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A global fetch whose upstream never answers: each request settles only when its own signal aborts. */
function hangingUpstream() {
  const fetcher = vi.fn(
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () => {
          reject(request.signal.reason);
        });
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("providerFetch", () => {
  it("gives up on a provider that never answers at exactly the shipped 30 s", async () => {
    const fetcher = hangingUpstream();
    let settled = false;
    const pending = providerFetch("runway.test_provider")("https://provider.test/v1/things").then(
      () => undefined,
      (error: unknown) => {
        settled = true;
        return error;
      },
    );
    await vi.advanceTimersByTimeAsync(29_999);
    // The first attempt is still waiting; a GET is safe to repeat, so a second follows the first's timeout.
    expect(settled).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1 + 10_000 + 30_000);
    expect(await pending).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(30),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("honours the timeout the caller passes, and sends a POST once", async () => {
    const fetcher = hangingUpstream();
    const pending = providerFetch("runway.test_provider", Duration.seconds(7))(
      "https://provider.test/v1/things",
      { method: "POST", body: "{}" },
    ).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(7000);
    expect(await pending).toMatchObject({
      code: "request_timed_out",
      timeout: Duration.seconds(7),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("passes the caller's headers and redirect mode through", async () => {
    const fetcher = vi.fn(async (_request: Request) => new Response("ok"));
    vi.stubGlobal("fetch", fetcher);
    await providerFetch("runway.test_provider")("https://provider.test/smoke", {
      headers: { "x-check": "1" },
      redirect: "manual",
    });
    const request = fetcher.mock.calls[0]?.[0];
    expect(request?.headers.get("x-check")).toBe("1");
    expect(request?.redirect).toBe("manual");
  });
});

describe("the provider timeouts", () => {
  it("default to 30 s and 60 s, the same in the options class, the schema and PROVIDER_TIMEOUTS", () => {
    const shipped = RunwayConfig$.parse({});
    expect(shipped.providerTimeout).toBe(Duration.seconds(30));
    expect(shipped.uploadTimeout).toBe(Duration.seconds(60));
    const options = new RunwayOptions();
    expect(options.providerTimeout).toBe(shipped.providerTimeout);
    expect(options.uploadTimeout).toBe(shipped.uploadTimeout);
    expect(PROVIDER_TIMEOUTS).toEqual({
      provider: Duration.seconds(30),
      upload: Duration.seconds(60),
    });
  });

  it("accept a host's own duration and refuse zero, a non-duration and more than five minutes", () => {
    expect(RunwayConfig$.parse({ providerTimeout: "PT45S" }).providerTimeout).toBe("PT45S");
    for (const bad of ["PT0S", "soon", "PT10M"])
      expect(RunwayConfig$.safeParse({ providerTimeout: bad }).success).toBe(false);
    expect(RunwayConfig$.safeParse({ uploadTimeout: "PT10M" }).success).toBe(false);
  });
});
