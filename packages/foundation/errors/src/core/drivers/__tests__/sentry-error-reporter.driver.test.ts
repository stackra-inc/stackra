/**
 * Stackra file contract:
 * Purpose: unit tests of `SentryErrorReporterDriver`: it is the `ErrorReporter` port; with the DSN secret set it POSTs
 *          one envelope to the project's endpoint with the auth header, tagged with the context's correlation id when
 *          given, else with the ids of the telemetry context it reported in; with no secret, a malformed one or a zero
 *          sample it sends nothing; a failed send and a throwing fetch never reach the caller; `flush` waits for sends;
 *          a failed or refused send is counted in `dropped` and the first loss writes one line without the error
 *          (STA-3953).
 * Boundary: test only; `fetch` is stubbed, so nothing leaves the process. The DSN is made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decision 6); ADR 0173; ADR 0147 (amendment of 2026-12-09: one
 *                     correlation id).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Clock, withTelemetryContext } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SentryConfig } from "#config/sentry.config";
import { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { SentryErrorReporterDriver } from "#core/drivers/sentry-error-reporter.driver";

const DSN = "https://pub@o1.ingest.example.test/42";

class FixedClock extends Clock {
  now(): Date {
    return new Date("2026-10-25T09:00:00.000Z");
  }
}

/** A store holding `value` under `SENTRY_DSN`. */
function secrets(value: string | undefined): SecretStore {
  return new (class extends SecretStore {
    get(name: string): string | undefined {
      return name === "SENTRY_DSN" ? value : undefined;
    }
  })();
}

function reporter(dsn: string | undefined, sampleRate = 1): SentryErrorReporterDriver {
  return new SentryErrorReporterDriver(
    buildConfig(SentryConfig, { values: { sampleRate } }),
    secrets(dsn),
    new FixedClock(),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe(SentryErrorReporterDriver, () => {
  it("is an ErrorReporter", () => {
    expect(reporter(undefined)).toBeInstanceOf(ErrorReporter);
  });

  it("posts one envelope to the project's endpoint", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const driver = reporter(DSN);
    driver.report(new Error("boom"));
    await driver.flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://o1.ingest.example.test/api/42/envelope/");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["x-sentry-auth"]).toContain("sentry_key=pub");
    expect(String(init.body)).toContain('"value":"boom"');
  });

  it("tags the envelope with the correlation id the caller gave", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const driver = reporter(DSN);
    driver.report(new Error("boom"), { correlationId: "req-7f3a" });
    driver.report(new Error("bare"));
    await driver.flush();
    const bodies = fetch.mock.calls.map((call) =>
      String((call as unknown as [string, RequestInit])[1].body),
    );
    expect(bodies[0]).toContain('"tags":{"correlation_id":"req-7f3a"}');
    expect(bodies[1]).not.toContain("correlation_id");
  });

  it("fills the ids the caller left out from the telemetry context of the work that reported", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const driver = reporter(DSN);
    const ids = {
      correlationId: "req-ambient",
      traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
      spanId: "00f067aa0ba902b7",
      scopeId: "scp_a",
    };
    withTelemetryContext(ids, () => {
      driver.report(new Error("boom"));
      driver.report(new Error("given"), { correlationId: "req-given" });
    });
    await driver.flush();
    const [ambient, given] = fetch.mock.calls.map((call) =>
      String((call as unknown as [string, RequestInit])[1].body),
    );
    expect(ambient).toContain('"tags":{"correlation_id":"req-ambient","scope_id":"scp_a"}');
    expect(ambient).toContain(
      `"contexts":{"trace":{"trace_id":"${ids.traceId}","span_id":"${ids.spanId}"}}`,
    );
    expect(given).toContain('"correlation_id":"req-given"');
  });

  it("sends nothing without a DSN, with a malformed one, or at a zero sample", async () => {
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal("fetch", fetch);
    for (const driver of [reporter(undefined), reporter("nonsense"), reporter(DSN, 0)]) {
      driver.report(new Error("boom"));
      await driver.flush();
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("never fails its caller", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    const driver = reporter(DSN);
    expect(() => driver.report(new Error("boom"))).not.toThrow();
    await expect(driver.flush()).resolves.toBeUndefined();
    vi.stubGlobal("fetch", () => {
      throw new Error("sync throw");
    });
    expect(() => reporter(DSN).report(new Error("boom"))).not.toThrow();
  });

  it("counts a failed or refused send as dropped and says so once, without the error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const statuses = [429, 500];
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          const status = statuses.shift();
          if (status === undefined) throw new Error("network down");
          return new Response(null, { status });
        }),
      );
      const driver = reporter(DSN);
      expect(driver.dropped).toBe(0);
      for (const message of ["one", "two", "three password=hunter2"])
        driver.report(new Error(message));
      await driver.flush();
      expect(driver.dropped).toBe(3);
      expect(warn).toHaveBeenCalledTimes(1);
      const line = JSON.parse(String(warn.mock.calls[0]?.[0])) as Record<string, unknown>;
      expect(line).toEqual({
        level: "warn",
        event: "errors.sentry_report_dropped",
        reason: "status 429",
      });
      expect(JSON.stringify(warn.mock.calls)).not.toContain("hunter2");
    } finally {
      warn.mockRestore();
    }
  });

  it("does not count a sampled-out report as dropped", () => {
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal("fetch", fetch);
    const driver = reporter(DSN, 0);
    driver.report(new Error("boom"));
    expect(fetch).not.toHaveBeenCalled();
    expect(driver.dropped).toBe(0);
  });
});
