/**
 * Stackra file contract:
 * Purpose: `SshTunnel`, an open SSH tunnel to a Compose host (STA-3273): which local port forwards each host port, and
 *          how to close it.
 * Boundary: type only; `openSshTunnel` answers it.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */

/** An open tunnel. */
export type SshTunnel = {
  /** The local port on 127.0.0.1 that forwards to each host port on the host's 127.0.0.1, by host port. */
  readonly ports: ReadonlyMap<number, number>;
  /** Ends the SSH process that holds the tunnel. */
  readonly close: () => void;
};
