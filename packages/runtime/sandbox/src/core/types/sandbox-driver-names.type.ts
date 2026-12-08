/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entries of this package's ports, so `DriverName<SandboxHost>` is
 *          `"none" | "memory" | "docker" | "daytona" | "cloudflare_containers"` and the egress ports narrow likewise.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `SandboxOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0263 (gen writes the wiring); ADR 0543.
 */
import type { EGRESS_AUDIT_SINK_DRIVERS } from "#core/constants/egress-audit-sink-drivers.constant";
import type { EGRESS_CREDENTIAL_SOURCE_DRIVERS } from "#core/constants/egress-credential-source-drivers.constant";
import type { EGRESS_POLICY_SOURCE_DRIVERS } from "#core/constants/egress-policy-source-drivers.constant";
import type { SANDBOX_FETCH_PROXY_DRIVERS } from "#core/constants/sandbox-fetch-proxy-drivers.constant";
import type { SANDBOX_HOST_DRIVERS } from "#core/constants/sandbox-host-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `SandboxHost`. */
    "sandbox.SandboxHost": (typeof SANDBOX_HOST_DRIVERS)[number];
    /** The driver names of `SandboxFetchProxy` a host may select. */
    "sandbox.SandboxFetchProxy": (typeof SANDBOX_FETCH_PROXY_DRIVERS)[number];
    /** The driver names of `EgressPolicySource`. */
    "sandbox.EgressPolicySource": (typeof EGRESS_POLICY_SOURCE_DRIVERS)[number];
    /** The driver names of `EgressCredentialSource`. */
    "sandbox.EgressCredentialSource": (typeof EGRESS_CREDENTIAL_SOURCE_DRIVERS)[number];
    /** The driver names of `EgressAuditSink`. */
    "sandbox.EgressAuditSink": (typeof EGRESS_AUDIT_SINK_DRIVERS)[number];
  }
}
