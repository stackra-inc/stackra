/**
 * Stackra file contract:
 * Purpose: `MemoryTunnelIngressDriver`, the in-memory driver of the `TunnelIngress` port (STA-3856 gap G1): keeps one
 *          route per host name, the last one ensured.
 * Boundary: calls nothing outside the process.
 * Runtime: node
 * Governing contract: ADR 0263; STA-3856.
 */
import { Driver } from "@stackra/container";

import { TunnelIngress } from "#core/ports/tunnel-ingress.port";
import type { ComposeIngressRule } from "#core/types/compose-ingress-rule.type";

/**
 * A tunnel's routes in memory.
 *
 * @example
 * const ingress = new MemoryTunnelIngressDriver();
 * ingress.routes.get("id.staging.figentra.com")?.service; // "http://zitadel-staging:8080"
 */
export class MemoryTunnelIngressDriver extends Driver(TunnelIngress) {
  /** The routes by host name. */
  readonly routes = new Map<string, ComposeIngressRule>();

  /** Keeps the route. */
  override async ensure(rule: ComposeIngressRule): Promise<void> {
    this.routes.set(rule.hostname, rule);
  }
}
