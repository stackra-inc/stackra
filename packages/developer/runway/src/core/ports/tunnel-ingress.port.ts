/**
 * Stackra file contract:
 * Purpose: the `TunnelIngress` port (STA-3856 gap G1): makes sure a host's tunnel routes a public host name to a
 *          stack's origin on the host's tunnel network, with an HTTP/2 origin when the stack asks for one.
 * Boundary: an abstract class that is its own token. It never creates or changes DNS (owner-only, even through
 *           OpenTofu). The `report` driver (`ReportTunnelIngressDriver`, `./node`) prints the route for the owner of
 *           the tunnel's configuration (on the ops host, the platform's OpenTofu stack) and changes nothing; the
 *           `memory` driver records routes for tests. A driver that writes a tunnel's remote configuration must merge
 *           the one host name and keep every other route.
 * Runtime: isomorphic
 * Governing contract: the owner's DNS ruling of 2026-12-06 (DNS is owner-only); ADR 0263; STA-3856.
 */
import { Port } from "@stackra/contracts";

import type { ComposeIngressRule } from "#core/types/compose-ingress-rule.type";

/** A host's tunnel routes. */
export abstract class TunnelIngress extends Port {
  /** Makes sure `rule` is routed (or reports it, for a driver that may not write); idempotent. */
  abstract ensure(rule: ComposeIngressRule): Promise<void>;
}
