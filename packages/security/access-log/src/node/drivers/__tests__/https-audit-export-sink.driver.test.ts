/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpsAuditExportSinkDriver`: one NDJSON POST per batch with the bearer token when set and
 *          none when not; an unset endpoint, a network failure and a non-2xx answer are `AuditExportFailedError`
 *          without the token; a collector that never answers is given up at `exportTimeout` (`outboundFetch`, ADR 0260
 *          amendment 2026-12-09); the committed manifest lists `worker` in the driver's `runtimes`, so gen keeps it in
 *          a Workers wiring (STA-3678).
 * Boundary: test only; `fetch` is stubbed (one `Request` per call, as `outboundFetch` sends it), so nothing leaves the
 *           process; the timeout runs on fake timers. The manifest is read from disk, not built.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 5); STA-1579; STA-3678; ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { readFileSync } from "node:fs";

import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { AccessLogConfig } from "#config/access-log.config";
import { AuditExportSink } from "#contracts/ports/audit-export-sink.port";
import { AuditExportFailedError } from "#core/errors/audit-export-failed.error";
import { HttpsAuditExportSinkDriver } from "#node/drivers/https-audit-export-sink.driver";

const URL = "https://siem.acme.example/ingest";

/** The committed member manifest of `@stackra/access-log`, three folders up from this test. */
const MANIFEST = new globalThis.URL("../../../../stackra.manifest.json", import.meta.url);
const BATCH = '{"id":"aud_1"}\n';

/** The driver over a config with `values`, and `token` as the `ACCESS_LOG_EXPORT_TOKEN` secret when given. */
const driverOf = (values: Partial<AccessLogConfig>, token?: string) => {
  const secrets = new (class extends SecretStore {
    get(name: string): string | undefined {
      return name === "ACCESS_LOG_EXPORT_TOKEN" ? token : undefined;
    }
  })();
  return new HttpsAuditExportSinkDriver(buildConfig(AccessLogConfig, { values, secrets }));
};

/** Stubs `fetch` answering `status`, recording each `Request` `outboundFetch` sends: URL, method, headers and body. */
function recordPosts(status: number) {
  const sent: { url: string; method: string; headers: Record<string, string>; body: string }[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    sent.push({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: await request.text(),
    });
    return new Response(null, { status });
  });
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe(HttpsAuditExportSinkDriver, () => {
  it("is an AuditExportSink driver", () => {
    expect(driverOf({ exportUrl: URL })).toBeInstanceOf(AuditExportSink);
  });

  it("posts the batch as NDJSON with the bearer token", async () => {
    const sent = recordPosts(204);
    await driverOf({ exportUrl: URL }, "tok_1").push(BATCH);
    expect(sent).toEqual([
      {
        url: URL,
        method: "POST",
        headers: { "content-type": "application/x-ndjson", authorization: "Bearer tok_1" },
        body: BATCH,
      },
    ]);
  });

  it("sends no authorization header without a token", async () => {
    const sent = recordPosts(200);
    await driverOf({ exportUrl: URL }).push(BATCH);
    expect(sent).toEqual([
      {
        url: URL,
        method: "POST",
        headers: { "content-type": "application/x-ndjson" },
        body: BATCH,
      },
    ]);
  });

  it("gives up a collector that never answers at exportTimeout, as AuditExportFailedError", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let sent = 0;
      // Never answers; rejects as the platform does once outboundFetch aborts the request's signal.
      vi.stubGlobal(
        "fetch",
        (request: Request) =>
          new Promise<Response>((_resolve, reject) => {
            sent += 1;
            request.signal.addEventListener("abort", () => reject(request.signal.reason), {
              once: true,
            });
          }),
      );
      const refused = driverOf({ exportUrl: URL, exportTimeout: Duration.seconds(3) })
        .push(BATCH)
        .catch((error: unknown) => error);
      let settled = false;
      void refused.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(2999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const error = await refused;
      expect(isRefusal(error, AuditExportFailedError)).toBe(true);
      expect(isRefusal((error as Error).cause, RequestTimedOutError)).toBe(true);
      // A POST is sent once.
      expect(sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses an unset endpoint, a network failure and a non-2xx answer", async () => {
    await expect(driverOf({}).push(BATCH)).rejects.toSatisfy((error) =>
      isRefusal(error, AuditExportFailedError),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );
    await expect(driverOf({ exportUrl: URL }).push(BATCH)).rejects.toSatisfy((error) =>
      isRefusal(error, AuditExportFailedError),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: 401 })),
    );
    const refused = await driverOf({ exportUrl: URL }, "tok_1")
      .push(BATCH)
      .catch((error: unknown) => error);
    expect(isRefusal(refused, AuditExportFailedError)).toBe(true);
    expect(JSON.stringify(refused)).not.toContain("tok_1");
  });

  it("is listed as worker-loadable in the manifest, so a Workers service keeps it (STA-3678)", () => {
    // gen's `isWorkerLoadable` reads `runtimes` from the manifest, not the class: both must say `worker`.
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as {
      drivers: { key: string; classes: Record<string, { class: string; runtimes?: string[] }> }[];
    };
    const sink = manifest.drivers.find((driver) => driver.key === "access_log.AuditExportSink");
    expect(sink?.classes.https?.class).toBe("HttpsAuditExportSinkDriver");
    expect(sink?.classes.https?.runtimes).toEqual(["node", "worker"]);
  });
});
