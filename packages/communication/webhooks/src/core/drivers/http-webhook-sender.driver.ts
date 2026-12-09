/**
 * Stackra file contract:
 * Purpose: the `http` `WebhookSender`, the native default (ADR 0224 decision 3): one `POST` through `outboundFetch`,
 *          the signed headers and the exact body, answering the endpoint's status.
 * Boundary: posts once (`attempts: 1`: the delivery job's queue owns the retries, about three days of them); never
 *           follows a redirect (a 3xx is the endpoint's answer and fails the attempt, so a receiver cannot bounce a
 *           signed delivery elsewhere) and never reads the response body. An attempt that the job's signal or
 *           `WebhooksConfig.deliveryTimeout` (15 seconds by default) aborts, or that the network fails, rejects with
 *           `RequestTimedOutError`, `UpstreamUnreachableError` or the platform's `AbortError`; any HTTP status is
 *           answered, not thrown.
 * Runtime: isomorphic
 * Governing contract: ADR 0224 (decision 3); ADR 0142 (transport behind drivers); the Standard Webhooks specification;
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is bounded by configuration).
 */
import { Driver } from "@stackra/container";
import { outboundFetch } from "@stackra/transport";

import type { WebhooksConfig } from "#config/webhooks.config";
import { WebhookSender } from "#contracts/index";
import type { WebhookRequest } from "#contracts/index";

/**
 * Posts deliveries through `outboundFetch`.
 *
 * @example
 * const status = await new HttpWebhookSenderDriver(buildConfig(WebhooksConfig)).send({ url, headers, body, signal });
 */
export class HttpWebhookSenderDriver extends Driver(WebhookSender) {
  /** The configuration holding the delivery timeout. */
  private readonly config: WebhooksConfig;

  /**
   * @param config - the webhooks configuration; its `deliveryTimeout` bounds each post.
   */
  constructor(config: WebhooksConfig) {
    super();
    this.config = config;
  }

  /**
   * Posts `request` and answers its status.
   *
   * @throws RequestTimedOutError when the endpoint does not answer within `deliveryTimeout`.
   * @throws UpstreamUnreachableError when the network fails.
   */
  async send(request: WebhookRequest): Promise<number> {
    const response = await outboundFetch(request.url, {
      name: "webhooks.delivery",
      timeout: this.config.deliveryTimeout,
      // Once: a retry here would double the queue's own schedule and its attempt log.
      attempts: 1,
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "manual",
      // The job's cancellation; outboundFetch combines it with the timeout.
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    await response.body?.cancel();
    return response.status;
  }
}
