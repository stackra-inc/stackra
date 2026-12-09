/**
 * Stackra file contract:
 * Purpose: the `http` `WebhookSender`, the native default (ADR 0224 decision 3): one `POST` through the egress guard
 *          (`egressFetch`), the signed headers and the exact body, answering the endpoint's status.
 * Boundary: posts once; never retries, never follows a redirect (a 3xx is the endpoint's answer and fails the attempt,
 *           so a receiver cannot bounce a signed delivery elsewhere) and never reads the response body. Before the post
 *           the guard resolves the host and refuses it when any address is on the platform floor (private, loopback,
 *           link-local and metadata, carrier-grade NAT, IPv6 unique-local) and pins the socket to the checked address
 *           on Node, so a receiver registered on a public name cannot be re-pointed at the platform's network: such an
 *           attempt rejects with `EgressRefusedError` and sends nothing, so it has no status to leak. Hosts the platform
 *           declared in `WebhooksConfig.trustedHosts` may sit on the floor. An attempt that the job's signal or the
 *           fifteen-second cap aborts, or that the network fails, rejects.
 * Runtime: isomorphic
 * Governing contract: ADR 0224 (decision 3); ADR 0142 (transport behind drivers); ADR 0546 (decision 6); the Standard
 *                     Webhooks specification.
 */
import { Driver } from "@stackra/container";
import { egressFetch } from "@stackra/egress";

import type { WebhooksConfig } from "#config/webhooks.config";
import { WebhookSender } from "#contracts/index";
import type { WebhookRequest } from "#contracts/index";

/** How long one endpoint may take to answer. */
const RESPONSE_TIMEOUT_MS = 15_000;

/**
 * Posts deliveries through the egress guard.
 *
 * @example
 * const status = await new HttpWebhookSenderDriver().send({ url, headers, body, signal });
 */
export class HttpWebhookSenderDriver extends Driver(WebhookSender) {
  /** The configuration naming the platform's own private receivers; none trusts no private host. */
  private readonly config: WebhooksConfig | undefined;

  /**
   * @param config - the webhooks configuration, whose `trustedHosts` may sit on a private network.
   */
  constructor(config?: WebhooksConfig) {
    super();
    this.config = config;
  }

  /**
   * Posts `request` and answers its status.
   *
   * @throws EgressRefusedError when the URL or an address its host resolves to is refused; nothing is sent.
   * @throws when the endpoint does not answer in time or the network fails.
   */
  async send(request: WebhookRequest): Promise<number> {
    const timeout = AbortSignal.timeout(RESPONSE_TIMEOUT_MS);
    const response = await egressFetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      egress: { trustedHosts: this.config?.trustedHosts ?? [] },
      signal: request.signal === undefined ? timeout : AbortSignal.any([request.signal, timeout]),
    });
    await response.body?.cancel();
    return response.status;
  }
}
