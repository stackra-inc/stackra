/**
 * Stackra file contract:
 * Purpose: `EgressGatewaySandboxFetchProxyDriver`, the `egress_gateway` driver of `SandboxFetchProxy` (ADR 0543 decision 4):
 *          a code step's `fetch` goes through the same `EgressGateway` as a container sandbox's traffic, under the
 *          egress policy its run reference names (`EgressPolicySource`), with its floor, allow-list, credentials and
 *          audit. The text body goes out as is and the response body comes back decoded as UTF-8.
 * Boundary: a reference with no policy is audited (`no_policy`) and refused; a denial reaches the code as a rejected
 *           `fetch`. `Sandbox` has already checked the run's own origin list; the gateway's allow-list is the second,
 *           policy-wide check. Web-standard, so it runs on every target. The file is named `egress-gateway-sandbox-
 *           fetch-proxy` so gen derives the driver name `egress_gateway` (the stem minus the port's name), which is the
 *           value `sandbox.fetchProxy` selects; any other stem leaves the port unresolved at boot.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: the gateway backs the code step's fetch proxy); ADR 0154 (decision 5).
 */
import { Driver } from "@stackra/container";

import { SandboxFetchProxy } from "#contracts/index";
import type {
  EgressPolicySource,
  SandboxFetchRequest,
  SandboxFetchResponse,
} from "#contracts/index";
import type { EgressGateway } from "#core/services/egress-gateway.service";

/**
 * A code step's fetch through the egress gateway.
 *
 * @example
 * // runway.yaml: config.sandbox.fetchProxy = egress_gateway (the default)
 */
export class EgressGatewaySandboxFetchProxyDriver extends Driver(SandboxFetchProxy) {
  /** The gateway every request passes. */
  private readonly gateway: EgressGateway;

  /** Where a run's policy comes from. */
  private readonly policies: EgressPolicySource;

  /**
   * @param gateway - the egress gateway.
   * @param policies - the policy of a run, by its reference.
   */
  constructor(gateway: EgressGateway, policies: EgressPolicySource) {
    super();
    this.gateway = gateway;
    this.policies = policies;
  }

  /** Implements `SandboxFetchProxy.fetch`, documented there. */
  async fetch(
    request: SandboxFetchRequest,
    reference: string,
    signal: AbortSignal,
  ): Promise<SandboxFetchResponse> {
    const policy = await this.policies.policyFor(reference);
    if (policy === undefined) return this.gateway.denyUnknown(reference, request);
    const response = await this.gateway.send(request, policy, signal);
    return {
      status: response.status,
      headers: response.headers,
      body: new TextDecoder().decode(response.body),
    };
  }
}
