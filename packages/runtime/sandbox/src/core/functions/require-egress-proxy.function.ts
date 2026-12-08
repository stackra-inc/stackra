/**
 * Stackra file contract:
 * Purpose: `requireEgressProxy(driver, spec)`, the check every `SandboxHost` driver makes before it creates a sandbox:
 *          the spec names the egress gateway as an `http:` or `https:` proxy URL, so the sandbox's traffic has a way
 *          out that is not direct. It returns the proxy's environment (`HTTP_PROXY`, `HTTPS_PROXY`, their lower-case
 *          forms, and an empty `NO_PROXY`), which the driver sets in the sandbox.
 * Boundary: pure. It refuses with `SandboxHostFailedError` (naming the driver and `create`) when the URL is missing or
 *           unreadable: a sandbox without the gateway is never created (ADR 0543 decision 4). Setting the variables is
 *           not the fence: each driver also closes the sandbox's direct network its own way.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: the egress gateway is required for every tenant sandbox).
 */
import type { SandboxSpec } from "#contracts/index";
import { SandboxHostFailedError } from "#core/errors/sandbox-host-failed.error";

/**
 * The proxy environment of `spec`'s gateway.
 *
 * @param driver - the driver asking, for the refusal.
 * @throws SandboxHostFailedError when the spec names no usable egress proxy.
 * @example
 * requireEgressProxy("docker", spec); // { HTTP_PROXY: "http://egress:3128", HTTPS_PROXY: "http://egress:3128", … }
 */
export function requireEgressProxy(driver: string, spec: SandboxSpec): Record<string, string> {
  let url: URL | undefined;
  try {
    url = new URL(spec.egressProxy);
  } catch {
    url = undefined;
  }
  if (url === undefined || (url.protocol !== "http:" && url.protocol !== "https:"))
    throw SandboxHostFailedError.create(
      { driver, operation: "create" },
      { cause: new Error("the spec names no egress gateway proxy (http: or https: URL)") },
    );
  const proxy = spec.egressProxy;
  return {
    HTTP_PROXY: proxy,
    HTTPS_PROXY: proxy,
    http_proxy: proxy,
    https_proxy: proxy,
    NO_PROXY: "",
    no_proxy: "",
  };
}
