/**
 * Stackra file contract:
 * Purpose: the `GatewayProbe` port: one HTTP GET of a product's public URL, which the smoke stage of `runway up`
 *          (STA-3856) uses to call the API gateway's own probes (`/healthz`, `/readyz`) over its host. The node driver
 *          uses `fetch` with a timeout; the memory driver answers from a map for tests.
 * Boundary: an abstract class that is its own token. It reads only: a GET with no credential, and only the status is
 *           kept, never the body.
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0542 (amendment of 2026-12-09: one API host per product); ADR 0263.
 */
import { Port } from "@stackra/contracts";

/** One GET of a public URL. */
export abstract class GatewayProbe extends Port {
  /**
   * The HTTP status of a GET of `url`, or `0` when the host did not answer (DNS, TLS, timeout); never throws for a
   * network failure.
   */
  abstract status(url: string): Promise<number>;
}
