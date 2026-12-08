/**
 * Stackra file contract:
 * Purpose: unit tests of `EgressGatewaySandboxFetchProxyDriver`: a code step's fetch goes through the gateway under the policy
 *          its run reference names and comes back as text; a reference with no policy is audited and refused.
 * Boundary: test only; the global `fetch` is replaced.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4); ADR 0154 (decision 5).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EgressGatewaySandboxFetchProxyDriver } from "#core/drivers/egress-gateway-sandbox-fetch-proxy.driver";
import { MemoryEgressPolicySourceDriver } from "#core/drivers/memory-egress-policy-source.driver";
import { POLICY, egressGateway, stubFetch } from "#core/__tests__/fixtures/egress.fixture";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe(EgressGatewaySandboxFetchProxyDriver, () => {
  it("sends a run's fetch under its policy and answers text", async () => {
    stubFetch([() => new Response("ünï", { status: 201, headers: { "x-a": "1" } })]);
    const { gateway, audit } = egressGateway();
    const policies = new MemoryEgressPolicySourceDriver().register("run_1", POLICY);
    const proxy = new EgressGatewaySandboxFetchProxyDriver(gateway, policies);
    const response = await proxy.fetch(
      { url: "https://registry.npmjs.org/a", method: "GET", headers: {} },
      "run_1",
      new AbortController().signal,
    );
    expect(response).toEqual({
      status: 201,
      headers: { "content-type": "text/plain;charset=UTF-8", "x-a": "1" },
      body: "ünï",
    });
    expect(audit.entries).toHaveLength(1);
  });

  it("refuses and audits a run with no policy", async () => {
    stubFetch([]);
    const { gateway, audit } = egressGateway();
    const proxy = new EgressGatewaySandboxFetchProxyDriver(
      gateway,
      new MemoryEgressPolicySourceDriver(),
    );
    await expect(
      proxy.fetch(
        { url: "https://registry.npmjs.org/a", method: "GET", headers: {} },
        "run_2",
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: "egress_denied", reason: "no_policy" });
    expect(audit.entries[0]).toMatchObject({ taskId: "run_2", decision: "denied" });
  });
});
