/**
 * Stackra file contract:
 * Purpose: `EgressPolicy`, what one call site lets the egress guard send: the schemes, whether a port may be named,
 *          the hosts it allows or denies, the deployment's own floor entries, the platform-declared hosts that may sit
 *          on the floor, and how many redirects it follows.
 * Boundary: a type only. Every field has a safe default (https only, any port, no allow-list, no extra floor, no
 *           trusted host, no redirect followed), so `{}` is the strict policy. Host entries are exact names or `*.`
 *           wildcards (`matchesHost`). A call site builds it from its package's configuration, never from tenant input.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decisions 1 and 3).
 */

/** The bound one call site sends within. */
export interface EgressPolicy {
  /** The URL schemes allowed, with their colon; `["https:"]` when absent. */
  readonly schemes?: readonly ("https:" | "http:")[];

  /** `true` refuses a URL that names a port (`https://host:8443`); any port is allowed when absent. */
  readonly defaultPortOnly?: boolean;

  /** When set, only these hosts are allowed (exact names or `*.` wildcards). */
  readonly allowHosts?: readonly string[];

  /** Hosts refused whatever else allows them. */
  readonly denyHosts?: readonly string[];

  /** The deployment's own floor entries (its control plane), added to the built-in floor. */
  readonly floorHosts?: readonly string[];

  /**
   * Hosts the platform itself declared (in code or platform configuration, never tenant input) that may sit on the
   * floor, such as the private tools namespace `*.tools.internal`; their names and addresses skip the floor check.
   */
  readonly trustedHosts?: readonly string[];

  /** Redirects followed, each hop checked again; `0` (a 3xx is returned as it came) when absent. */
  readonly maxRedirects?: number;
}
