/**
 * Stackra file contract:
 * Purpose: `ComposeHost`, the Docker host one environment's services ship to over SSH (STA-3273), as `composeHostOf`
 *          reads it from `targets.compose.hosts.<env>` with Runway's defaults applied: the environment, the address,
 *          the SSH user and port, the host's public key (its type and body, the comment dropped) and the folder the
 *          host keeps each project's folders under.
 * Boundary: type only; public values, never a credential (the deploy job's SSH agent holds the private key).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); ADR 0173; STA-3273.
 */

/** One environment's Docker host, reached over SSH. */
export type ComposeHost = {
  /** The environment whose services run there. */
  readonly environment: string;
  /** The host's DNS name or IP address. */
  readonly address: string;
  /** The SSH user the deploy signs in as. */
  readonly user: string;
  /** The SSH port. */
  readonly port: number;
  /** The host's public SSH key, `<type> <base64>`: the only key the deploy trusts for this host. */
  readonly hostKey: string;
  /** The absolute folder the host keeps each project's folders under (`<directory>/<project>/`). */
  readonly directory: string;
};
