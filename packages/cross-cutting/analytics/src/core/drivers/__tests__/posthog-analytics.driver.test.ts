/**
 * Stackra file contract:
 * Purpose: unit tests of the `posthog` `AnalyticsDriver`: the batch request it sends (endpoint, key, events in order
 *          with their capture time, no person profile before identify), the envelope ids and page path mapped to PostHog,
 *          the user, groups, `$identify` and `$groupidentify` of identity stitching, the
 *          `sendBeacon` path for a closing page, the ingest
 *          origin preferred over the host, no request for an empty list, and the errors for a missing key and an
 *          error status; `erasePerson` finds the subject's persons by distinct id and deletes each with its events and
 *          recordings through the private API host, counts an already-deleted person, and rejects without the personal
 *          API key or project id and on an error status; an error status is the catalogued `upstream_failed` (5xx) or
 *          `upstream_refused` (another 4xx), and a hanging PostHog is refused with `RequestTimedOutError` at exactly
 *          `posthogTimeout`, for the batch and for the erasure lookup.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), no network, and the timeout tests run on fake
 *           timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0298; ADR 0071; ADR 0189 (decision 2); STA-1582; ADR 0260 (amendment
 *                     2026-12-09, STA-3923).
 */
import { buildConfig, MemorySecretStoreDriver } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import {
  RequestTimedOutError,
  UpstreamFailedError,
  UpstreamRefusedError,
} from "@stackra/transport";
import { vi } from "vitest";

import { AnalyticsConfig } from "#config/analytics.config";
import { AnalyticsDeliveryKind } from "#contracts/enums/analytics-delivery-kind.enum";
import { AnalyticsDriver } from "#contracts/ports/analytics-driver.port";
import { PosthogAnalyticsDriver } from "#core/drivers/posthog-analytics.driver";

const config = buildConfig(AnalyticsConfig, {
  values: { driver: "posthog", posthogKey: "phc_test", posthogHost: "https://eu.i.posthog.com/" },
});

/** A delivery named `name`. */
const delivery = (name: string, properties: Record<string, unknown> = {}) => ({
  eventId: "evt_01jbadk0g0aaaaaaaaaaaaaaaa",
  anonymousId: "anon_01jbadk0g0bbbbbbbbbbbbbbbb",
  sessionId: "ses_01jbadk0g0cccccccccccccccc",
  context: { library: { name: "@stackra/analytics" } },
  name,
  properties,
  occurredAt: "2026-10-25T09:00:00.000Z",
});

/** Stubs `fetch` with one status and returns the spy. */
function answer(status = 200) {
  const fetch = vi.fn(() => Promise.resolve(new Response("{}", { status })));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** The URL, method, keepalive and parsed body of the `index`th request. */
async function request(fetch: ReturnType<typeof answer>, index = 0) {
  const [sent] = fetch.mock.calls[index] as unknown as [Request];
  return {
    url: sent.url,
    init: { method: sent.method, keepalive: sent.keepalive },
    body: JSON.parse(await sent.text()),
  };
}

/** A `fetch` that never answers and rejects, as the platform does, once the request's signal aborts. */
function hang() {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (sent: Request) =>
        new Promise((_, reject) => {
          sent.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    ),
  );
}

/** A config with the private API set up, the personal key from the secret store. */
const eraseConfig = buildConfig(AnalyticsConfig, {
  values: {
    driver: "posthog",
    posthogApiHost: "https://posthog.acme.example/",
    posthogProjectId: "42",
  },
  secrets: new MemorySecretStoreDriver().set("ANALYTICS_POSTHOG_PERSONAL_API_KEY", "phx_test"),
});

/** Stubs `fetch`: the lookup finds `ids`, each delete answers `deleteStatus`. */
function persons(ids: string[], deleteStatus = 202, lookupStatus = 200) {
  const fetch = vi.fn((sent: Request) =>
    Promise.resolve(
      sent.method === "DELETE"
        ? new Response(null, { status: deleteStatus })
        : new Response(JSON.stringify({ results: ids.map((id) => ({ id })) }), {
            status: lookupStatus,
          }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PosthogAnalyticsDriver", () => {
  it("is a driver of AnalyticsDriver", () => {
    expect(new PosthogAnalyticsDriver(config)).toBeInstanceOf(AnalyticsDriver);
    expect(kindOf(PosthogAnalyticsDriver)?.kind).toBe("driver");
  });

  it("posts the deliveries in order to the batch endpoint", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([
      delivery("lead.submitted", { plan: "pro" }),
      delivery("newsletter.joined"),
    ]);
    const { url, init, body } = await request(fetch);
    expect(url).toBe("https://eu.i.posthog.com/batch/");
    expect(init.method).toBe("POST");
    // lets the last events of a closing page still arrive
    expect(init.keepalive).toBe(true);
    expect(body.api_key).toBe("phc_test");
    expect(body.batch.map((event: { event: string }) => event.event)).toEqual([
      "lead.submitted",
      "newsletter.joined",
    ]);
    expect(body.batch[0]).toMatchObject({
      timestamp: "2026-10-25T09:00:00.000Z",
      properties: { plan: "pro", $process_person_profile: false },
    });
  });

  it("sends the delivery's ids and page path, making none of its own", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([
      {
        ...delivery("a.one"),
        context: { library: { name: "@stackra/analytics" }, page: { path: "/pricing" } },
      },
      delivery("a.two"),
    ]);
    const [first, second] = (await request(fetch)).body.batch;
    expect(first.properties).toMatchObject({
      distinct_id: "anon_01jbadk0g0bbbbbbbbbbbbbbbb",
      $session_id: "ses_01jbadk0g0cccccccccccccccc",
      $insert_id: "evt_01jbadk0g0aaaaaaaaaaaaaaaa",
      $pathname: "/pricing",
    });
    expect(second.properties).not.toHaveProperty("$pathname");
  });

  // @covers sta-1624:FR-007
  it("maps the coarse device context and turns GeoIP off on a server", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([
      {
        ...delivery("a.one"),
        context: {
          library: { name: "@stackra/analytics" },
          appVersion: "1.4.0",
          device: { os: "ios", osVersion: "18.0", build: "42", type: "phone" },
        },
      },
      delivery("a.two"),
    ]);
    const [first, second] = (await request(fetch)).body.batch;
    expect(first.properties).toMatchObject({
      $app_version: "1.4.0",
      $os: "ios",
      $os_version: "18.0",
      $app_build: "42",
      $device_type: "phone",
      $geoip_disable: true,
    });
    expect(second.properties).not.toHaveProperty("$os");
  });

  it("sends an identified visitor's events as the user, with groups and a person profile", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([
      { ...delivery("a.one"), userId: "usr_1", groups: { scope: "scp_1" } },
    ]);
    expect((await request(fetch)).body.batch[0].properties).toMatchObject({
      distinct_id: "usr_1",
      $groups: { scope: "scp_1" },
      $process_person_profile: true,
    });
  });

  it("maps identify to $identify and group to $groupidentify", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([
      { ...delivery("identify"), kind: AnalyticsDeliveryKind.Identify, userId: "usr_1" },
      {
        ...delivery("group", { type: "scope", id: "scp_1" }),
        kind: AnalyticsDeliveryKind.Group,
        userId: "usr_1",
        groups: { scope: "scp_1" },
      },
    ]);
    const [identify, group] = (await request(fetch)).body.batch;
    expect(identify).toMatchObject({
      event: "$identify",
      properties: {
        distinct_id: "usr_1",
        $anon_distinct_id: "anon_01jbadk0g0bbbbbbbbbbbbbbbb",
      },
    });
    expect(group).toMatchObject({
      event: "$groupidentify",
      properties: { distinct_id: "usr_1", $group_type: "scope", $group_key: "scp_1" },
    });
    expect(group.properties).not.toHaveProperty("type");
  });

  it("hands a batch to sendBeacon as the same body, and answers whether the browser took it", async () => {
    const beacon = vi.fn((_url: string, _data: Blob) => true);
    vi.stubGlobal("navigator", { sendBeacon: beacon });
    const driver = new PosthogAnalyticsDriver(config);
    expect(driver.beacon([delivery("lead.submitted", { plan: "pro" })])).toBe(true);
    const [url, data] = beacon.mock.calls[0] as [string, Blob];
    expect(url).toBe("https://eu.i.posthog.com/batch/");
    const body = JSON.parse(await data.text());
    expect(body).toMatchObject({ api_key: "phc_test", batch: [{ event: "lead.submitted" }] });
    beacon.mockReturnValueOnce(false);
    expect(driver.beacon([delivery("a.one")])).toBe(false);
  });

  it("answers false to a beacon without sendBeacon or a key", () => {
    vi.stubGlobal("navigator", {});
    expect(new PosthogAnalyticsDriver(config).beacon([delivery("a.one")])).toBe(false);
    vi.stubGlobal("navigator", { sendBeacon: () => true });
    const keyless = buildConfig(AnalyticsConfig, { values: { posthogKey: null } });
    expect(new PosthogAnalyticsDriver(keyless).beacon([delivery("a.one")])).toBe(false);
  });

  it("sends to the ingest origin when one is set", async () => {
    const fetch = answer();
    const proxied = buildConfig(AnalyticsConfig, {
      values: { posthogKey: "phc_test", ingestOrigin: "https://www.acme.example/ingest" },
    });
    await new PosthogAnalyticsDriver(proxied).send([delivery("lead.submitted")]);
    expect((await request(fetch)).url).toBe("https://www.acme.example/ingest/batch/");
  });

  it("requests nothing for an empty list", async () => {
    const fetch = answer();
    await new PosthogAnalyticsDriver(config).send([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("throws without a PostHog key", async () => {
    const fetch = answer();
    const keyless = buildConfig(AnalyticsConfig);
    await expect(
      new PosthogAnalyticsDriver(keyless).send([delivery("lead.submitted")]),
    ).rejects.toThrow(/posthogKey is not set/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("throws the catalogued refusal on an error status: retryable for a 5xx, not for another 4xx", async () => {
    answer(503);
    await expect(
      new PosthogAnalyticsDriver(config).send([delivery("lead.submitted")]),
    ).rejects.toBeInstanceOf(UpstreamFailedError);
    answer(400);
    await expect(
      new PosthogAnalyticsDriver(config).send([delivery("lead.submitted")]),
    ).rejects.toBeInstanceOf(UpstreamRefusedError);
  });

  it("is refused with RequestTimedOutError when PostHog hangs past the configured timeout", async () => {
    vi.useFakeTimers();
    hang();
    const slow = buildConfig(AnalyticsConfig, {
      values: { posthogKey: "phc_test", posthogTimeout: Duration.seconds(4) },
    });
    const pending = new PosthogAnalyticsDriver(slow)
      .send([delivery("lead.submitted")])
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await pending).toBeInstanceOf(RequestTimedOutError);
  });

  describe("erasePerson", () => {
    it("finds the subject's persons by distinct id and deletes each with its events", async () => {
      const fetch = persons(["p-1", "p-2"]);
      await expect(new PosthogAnalyticsDriver(eraseConfig).erasePerson("usr_1")).resolves.toBe(2);
      const base = "https://posthog.acme.example/api/projects/42/persons/";
      expect(
        (fetch.mock.calls as unknown as [Request][]).map(([sent]) => [sent.method, sent.url]),
      ).toEqual([
        ["GET", `${base}?distinct_id=usr_1`],
        ["DELETE", `${base}p-1/?delete_events=true&delete_recordings=true`],
        ["DELETE", `${base}p-2/?delete_events=true&delete_recordings=true`],
      ]);
      for (const [sent] of fetch.mock.calls as unknown as [Request][])
        expect(sent.headers.get("authorization")).toBe("Bearer phx_test");
    });

    it("answers 0 when PostHog knows no person, and counts one already deleted", async () => {
      persons([]);
      await expect(new PosthogAnalyticsDriver(eraseConfig).erasePerson("usr_1")).resolves.toBe(0);
      persons(["p-1"], 404);
      await expect(new PosthogAnalyticsDriver(eraseConfig).erasePerson("usr_1")).resolves.toBe(1);
    });

    it("rejects without the personal API key or the project id, before any request", async () => {
      const fetch = persons(["p-1"]);
      await expect(new PosthogAnalyticsDriver(config).erasePerson("usr_1")).rejects.toThrow(
        /ANALYTICS_POSTHOG_PERSONAL_API_KEY/,
      );
      expect(fetch).not.toHaveBeenCalled();
    });

    it("rejects on an error status with the catalogued refusal", async () => {
      persons([], 202, 401);
      await expect(
        new PosthogAnalyticsDriver(eraseConfig).erasePerson("usr_1"),
      ).rejects.toBeInstanceOf(UpstreamRefusedError);
      persons(["p-1"], 500);
      await expect(
        new PosthogAnalyticsDriver(eraseConfig).erasePerson("usr_1"),
      ).rejects.toBeInstanceOf(UpstreamFailedError);
    });

    it("is refused with RequestTimedOutError when the person lookup hangs past the configured timeout", async () => {
      vi.useFakeTimers();
      hang();
      const slow = buildConfig(AnalyticsConfig, {
        values: {
          driver: "posthog",
          posthogApiHost: "https://posthog.acme.example/",
          posthogProjectId: "42",
          posthogTimeout: Duration.seconds(4),
        },
        secrets: new MemorySecretStoreDriver().set(
          "ANALYTICS_POSTHOG_PERSONAL_API_KEY",
          "phx_test",
        ),
      });
      // the lookup is a GET, which the transport repeats once after a timeout: two waits, then the refusal
      const pending = new PosthogAnalyticsDriver(slow)
        .erasePerson("usr_1")
        .catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(4000 + 4000 + 5000);
      expect(await pending).toBeInstanceOf(RequestTimedOutError);
    });
  });
});
