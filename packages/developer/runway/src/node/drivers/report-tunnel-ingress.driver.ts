/**
 * Stackra file contract:
 * Purpose: `ReportTunnelIngressDriver`, the `report` driver of the `TunnelIngress` port (STA-3856 gap G1), the default
 *          of `runway compose deploy`: it prints the route a stack needs, host name to origin with the HTTP/2 origin
 *          setting, for the owner of the tunnel's configuration to hold. On the ops host the tunnel is remotely managed
 *          and its routes are OpenTofu resources of the platform repository (`infra`, stack `eu-fsn1`), so Runway names
 *          the route there instead of writing a configuration OpenTofu would undo.
 * Boundary: changes nothing and calls nothing; never touches DNS (owner-only).
 * Runtime: node
 * Governing contract: the owner's DNS ruling of 2026-12-06; platform hosts/ops RUNBOOK (tunnel routes are OpenTofu
 *                     resources); STA-3856.
 */
import { Driver } from "@stackra/container";

import { TunnelIngress } from "#core/ports/tunnel-ingress.port";
import type { ComposeIngressRule } from "#core/types/compose-ingress-rule.type";

/**
 * Prints the tunnel routes a stack needs.
 *
 * @example
 * const ingress = Object.assign(new ReportTunnelIngressDriver(), { log: (line: string) => console.log(line) });
 */
export class ReportTunnelIngressDriver extends Driver(TunnelIngress) {
  /** Where the route goes; the command passes its output. */
  log: (line: string) => void = () => undefined;

  /** Prints the route. */
  override async ensure(rule: ComposeIngressRule): Promise<void> {
    this.log(
      `tunnel route: ${rule.hostname} -> ${rule.service}${rule.http2Origin ? " (originRequest.http2Origin: true)" : ""}; hold it in the tunnel's configuration (the ops host: platform infra, stack eu-fsn1); the DNS record is the owner's`,
    );
  }
}
