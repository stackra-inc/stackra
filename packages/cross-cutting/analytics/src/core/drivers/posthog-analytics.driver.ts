/**
 * Stackra file contract:
 * Purpose: the `posthog` driver of the `AnalyticsDriver` port: posts the deliveries it is handed, in order, to
 *          PostHog's batch capture endpoint (`POST <ingestOrigin or posthogHost>/batch/`) with the project key.
 * Boundary: `outboundFetch`, no vendor SDK, no cookie and no storage. `AnalyticsClient` keeps the consent gate and the
 *           bounded queue and calls `send` only once the category is granted. The driver makes no id of its own: the
 *           delivery's `userId` (once identified) or else `anonymousId` is the `distinct_id`, its `sessionId` the
 *           `$session_id`, its `eventId` the `$insert_id`, its page path the `$pathname`, its groups `$groups`, its
 *           coarse `appVersion` and `device` `$app_version`, `$os`, `$os_version`, `$app_build` and `$device_type`
 *           (ADR 0483); on a server (the analytics service's fan-out, the action relay) GeoIP is off, since the request
 *           address is the service's; an `identify` delivery is PostHog's `$identify` (with `$anon_distinct_id`, which merges the two) and a `group`
 *           delivery its `$groupidentify`. Only an identified visitor's events build a person profile
 *           (`$process_person_profile`). Each delivery's capture time is its `timestamp`. A missing
 *           key rejects, and so does a call that fails: every call waits `AnalyticsConfig.posthogTimeout` (10 s by
 *           default) and a hang is `request_timed_out`, an unreachable PostHog `upstream_unreachable`, an error status
 *           `upstream_failed` (a 5xx or 429, retryable) or `upstream_refused` (another 4xx), through `requireOk`. The
 *           client's delivery engine retries the batch (the driver's batch `POST` is sent once; the lookup `GET` and
 *           delete `DELETE` of an erasure are idempotent, so the transport repeats one once after a transient
 *           failure). `beacon` sends the same body through `navigator.sendBeacon` when the page closes. `erasePerson`
 *           (server, STA-1582) finds the persons whose distinct id is the subject through the private API
 *           (`GET <posthogApiHost>/api/projects/<posthogProjectId>/persons/?distinct_id=`) and deletes each with its
 *           events and recordings (`DELETE .../persons/<id>/?delete_events=true&delete_recordings=true`), authorised
 *           by the personal API key secret; a missing key or project id rejects as a configuration error, never a
 *           silent success, and a person already gone (404) counts as deleted, so a redelivery completes.
 * Runtime: isomorphic
 * Governing contract: ADR 0298 (decisions 1 and 5); ADR 0483 (decision 6); ADR 0071 (no identifier before consent); ADR 0294 (decisions 16
 *                     and 17); ADR 0266 (one option, one driver); ADR 0189 (decision 2:
 *                     erasure reaches every copy); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";
import { outboundFetch, requireOk } from "@stackra/transport";

import type { AnalyticsConfig } from "#config/analytics.config";
import { AnalyticsDriver } from "#contracts/ports/analytics-driver.port";
import type { AnalyticsDelivery } from "#contracts/types/analytics-delivery.type";
import { AnalyticsDeliveryKind } from "#contracts/enums/analytics-delivery-kind.enum";

// shortcut: a Node runtime (a service or a Worker with Node compatibility) is taken as a server send, whose request
// address is the service's and must not feed GeoIP; pass it in from the host if a client ever runs on Node.
const ON_SERVER =
  typeof (globalThis as { readonly process?: { readonly versions?: { readonly node?: unknown } } })
    .process?.versions?.node === "string";

/** One PostHog batch item. */
interface PosthogEvent {
  readonly event: string;
  readonly timestamp: string;
  readonly properties: Readonly<Record<string, unknown>>;
}

/** PostHog's device properties from the delivery's coarse context (ADR 0483 decision 6); none that is unset. */
function devicePropertiesOf(delivery: AnalyticsDelivery): Readonly<Record<string, string>> {
  const { appVersion, device } = delivery.context;
  return {
    ...(appVersion === undefined ? {} : { $app_version: appVersion }),
    ...(device === undefined ? {} : { $os: device.os }),
    ...(device?.osVersion === undefined ? {} : { $os_version: device.osVersion }),
    ...(device?.build === undefined ? {} : { $app_build: device.build }),
    ...(device?.type === undefined ? {} : { $device_type: device.type }),
  };
}

/**
 * The PostHog batch item of `delivery`: an event as `distinct_id` (the user once identified, else the anonymous id),
 * an `identify` as `$identify` with `$anon_distinct_id`, a `group` as `$groupidentify`; groups go in `$groups`. Only an
 * identified visitor gets a person profile.
 */
function posthogEventOf(delivery: AnalyticsDelivery): PosthogEvent {
  const kind = delivery.kind ?? AnalyticsDeliveryKind.Track;
  const common = {
    distinct_id: delivery.userId ?? delivery.anonymousId,
    $session_id: delivery.sessionId,
    $insert_id: delivery.eventId,
    ...(delivery.context.page ? { $pathname: delivery.context.page.path } : {}),
    ...(delivery.groups ? { $groups: delivery.groups } : {}),
    ...devicePropertiesOf(delivery),
    ...(ON_SERVER ? { $geoip_disable: true } : {}),
    $process_person_profile: delivery.userId !== undefined,
  };
  if (kind === AnalyticsDeliveryKind.Identify)
    return {
      event: "$identify",
      timestamp: delivery.occurredAt,
      properties: { ...common, $anon_distinct_id: delivery.anonymousId },
    };
  if (kind === AnalyticsDeliveryKind.Group)
    return {
      event: "$groupidentify",
      timestamp: delivery.occurredAt,
      properties: {
        ...common,
        $group_type: String(delivery.properties.type),
        $group_key: String(delivery.properties.id),
      },
    };
  return {
    event: delivery.name,
    timestamp: delivery.occurredAt,
    properties: { ...delivery.properties, ...common },
  };
}

/**
 * Sends analytics events to PostHog.
 *
 * @example
 * const driver = new PosthogAnalyticsDriver(buildConfig(AnalyticsConfig, { values: { posthogKey: "phc_..." } }));
 * await driver.send(deliveries); // the envelope v2 deliveries `AnalyticsClient` builds after consent
 */
export class PosthogAnalyticsDriver extends Driver(AnalyticsDriver) {
  /** Holds the PostHog key and host, the ingest origin and the queue bound. */
  protected readonly config: AnalyticsConfig;

  /**
   * @param config - holds the PostHog project key and host and the ingest origin.
   */
  constructor(config: AnalyticsConfig) {
    super();
    this.config = config;
  }

  /**
   * Posts `deliveries` to PostHog in the order given.
   *
   * @throws Error when no PostHog key is configured.
   * @throws RequestTimedOutError when PostHog does not answer within `posthogTimeout`.
   * @throws UpstreamUnreachableError when PostHog cannot be reached.
   * @throws UpstreamFailedError when PostHog answers a 5xx or 429 (retryable), `UpstreamRefusedError` for any other 4xx.
   */
  send(deliveries: readonly AnalyticsDelivery[]): Promise<void> {
    return this.post(deliveries);
  }

  /**
   * Hands `deliveries` to `navigator.sendBeacon` as one batch capture body, for a closing page; `false` where the
   * platform has no beacon (a server, React Native), no key is set, or the browser refuses the payload.
   */
  override beacon(deliveries: readonly AnalyticsDelivery[]): boolean {
    if (deliveries.length === 0) return true;
    const scope = globalThis as {
      readonly navigator?: { readonly sendBeacon?: (url: string, data: Blob) => boolean };
    };
    const send = scope.navigator?.sendBeacon;
    const { posthogKey } = this.config;
    if (typeof send !== "function" || posthogKey === null || posthogKey === "") return false;
    const { url, body } = this.requestOf(deliveries);
    return send.call(scope.navigator, url, new Blob([body], { type: "application/json" }));
  }

  /**
   * Deletes every PostHog person whose distinct id is `subject`, with its events and recordings; the number found.
   *
   * @throws Error when the personal API key or the project id is not configured.
   * @throws RequestTimedOutError, UpstreamUnreachableError, UpstreamFailedError or UpstreamRefusedError as `send`
   *         does, for the lookup and for each delete (a 404 on a delete is a person already gone, not an error).
   */
  override async erasePerson(subject: string): Promise<number> {
    const { posthogPersonalApiKey, posthogProjectId, posthogApiHost, posthogTimeout } = this.config;
    if (posthogPersonalApiKey === "" || posthogProjectId === "")
      throw new Error(
        "AnalyticsConfig.posthogPersonalApiKey (secret ANALYTICS_POSTHOG_PERSONAL_API_KEY) and posthogProjectId " +
          "are not set, so the erased subject's PostHog person cannot be deleted",
      );
    const persons = `${posthogApiHost.replace(/\/+$/, "")}/api/projects/${encodeURIComponent(posthogProjectId)}/persons/`;
    const headers = { authorization: `Bearer ${posthogPersonalApiKey}` };
    const found = await requireOk(
      await outboundFetch(`${persons}?distinct_id=${encodeURIComponent(subject)}`, {
        name: "analytics.posthog_person_lookup",
        timeout: posthogTimeout,
        headers,
      }),
    );
    const { results = [] } = (await found.json()) as { results?: { id: string }[] };
    for (const { id } of results) {
      const removed = await outboundFetch(
        `${persons}${encodeURIComponent(id)}/?delete_events=true&delete_recordings=true`,
        {
          name: "analytics.posthog_person_delete",
          timeout: posthogTimeout,
          method: "DELETE",
          headers,
        },
      );
      // 404: a redelivery after a partial run already deleted this one.
      if (removed.status !== 404) await requireOk(removed);
    }
    return results.length;
  }

  /**
   * One batch capture request for `deliveries`; nothing is requested for an empty list.
   *
   * @throws Error when no PostHog key is configured.
   * @throws RequestTimedOutError when PostHog does not answer within `posthogTimeout`.
   * @throws UpstreamUnreachableError when PostHog cannot be reached.
   * @throws UpstreamFailedError when PostHog answers a 5xx or 429 (retryable), `UpstreamRefusedError` for any other 4xx.
   */
  protected async post(deliveries: readonly AnalyticsDelivery[]): Promise<void> {
    if (deliveries.length === 0) return;
    const { url, body } = this.requestOf(deliveries);
    await requireOk(
      await outboundFetch(url, {
        name: "analytics.posthog_batch",
        timeout: this.config.posthogTimeout,
        method: "POST",
        headers: { "content-type": "application/json" },
        // Lets the last events of a closing page still arrive.
        keepalive: true,
        body,
      }),
    );
  }

  /**
   * The batch capture URL and JSON body of `deliveries`.
   *
   * @throws Error when no PostHog key is configured.
   */
  private requestOf(deliveries: readonly AnalyticsDelivery[]): { url: string; body: string } {
    const { posthogKey, posthogHost, ingestOrigin } = this.config;
    if (posthogKey === null || posthogKey === "")
      throw new Error("AnalyticsConfig.posthogKey is not set, so PostHog cannot be sent to");
    return {
      url: `${(ingestOrigin || posthogHost).replace(/\/+$/, "")}/batch/`,
      body: JSON.stringify({
        api_key: posthogKey,
        batch: deliveries.map((delivery) => posthogEventOf(delivery)),
      }),
    };
  }
}
