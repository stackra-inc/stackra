/**
 * Stackra file contract:
 * Purpose: `EgressProxyOptions`, what `serveEgressProxy` runs with: the gateway, the policy source, the token key,
 *          the floor (for the DNS check) and the largest request body it reads.
 * Boundary: a type only; the host builds it from the container (`EgressGateway`, `EgressPolicySource`) and
 *           `SandboxConfig` (`egressTokenKey`, `egress.floorHosts`, `egress.maxResponseBytes`).
 * Runtime: node
 * Governing contract: ADR 0543 (decision 4).
 */
import type { EgressPolicySource } from "#contracts/index";
import type { EgressGateway } from "#core/services/egress-gateway.service";

/** How the egress proxy runs. */
export interface EgressProxyOptions {
  /** The gateway every request passes. */
  readonly gateway: EgressGateway;

  /** The policy of a task, by the reference in the proxy credentials. */
  readonly policies: EgressPolicySource;

  /** The token key (`SANDBOX_EGRESS_TOKEN_KEY`); the proxy refuses to start without one. */
  readonly tokenKey: string;

  /** The deployment's extra floor entries, for the DNS check. */
  readonly floorHosts: readonly string[];

  /** The largest request body read from a sandbox, in bytes. */
  readonly maxRequestBytes: number;
}
