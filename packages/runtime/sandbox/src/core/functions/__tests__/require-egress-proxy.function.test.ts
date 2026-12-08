/**
 * Stackra file contract:
 * Purpose: unit tests of `requireEgressProxy`: an `http:` or `https:` proxy gives the six proxy variables; a missing,
 *          unreadable or other-scheme proxy refuses with `sandbox_host_failed` naming the driver.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import type { SandboxSpec } from "#contracts/index";
import { requireEgressProxy } from "#core/functions/require-egress-proxy.function";

/** A spec with `egressProxy`. */
const spec = (egressProxy: string) => ({ egressProxy }) as SandboxSpec;

describe(requireEgressProxy, () => {
  it("gives the proxy environment", () => {
    expect(requireEgressProxy("docker", spec("http://egress:3128"))).toEqual({
      HTTP_PROXY: "http://egress:3128",
      HTTPS_PROXY: "http://egress:3128",
      http_proxy: "http://egress:3128",
      https_proxy: "http://egress:3128",
      NO_PROXY: "",
      no_proxy: "",
    });
  });

  it("refuses a spec with no usable proxy", () => {
    for (const proxy of ["", "egress:3128", "socks5://egress:1080"])
      expect(() => requireEgressProxy("docker", spec(proxy)), proxy).toThrow(
        expect.objectContaining({
          code: "sandbox_host_failed",
          driver: "docker",
          operation: "create",
        }),
      );
  });
});
