/**
 * Stackra file contract:
 * Purpose: `SandboxExposedPort`, what `SandboxHost.expose` gives for a port a sandbox listens on: the port and the
 *          provider's upstream address the platform's proxy forwards to.
 * Boundary: a type only. `upstream` is the provider's raw address and never reaches a user: the platform's proxy
 *           issues the short-lived, tenant-scoped URL a person opens and forwards it here (ADR 0543 decision 2).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: expose(port) behind the platform's proxy).
 */

/**
 * An exposed port.
 *
 * @example
 * const exposed: SandboxExposedPort = { port: 5173, upstream: "https://5173-sbx_1f2e.proxy.provider.example" };
 */
export interface SandboxExposedPort {
  /** The port inside the sandbox. */
  readonly port: number;

  /** The provider's address the platform's proxy forwards to. */
  readonly upstream: string;
}
