/**
 * Stackra file contract:
 * Purpose: `WORKER_GATEWAY`, the fixed names of a product's API gateway on the Workers target (STA-3827): the key the
 *          gateway Worker is known by (in a deploy record, `gateway=<version>`, and in `--only`), so no Workers member
 *          may take it while the gateway runs, and the paths the gateway answers itself, which no service mount may
 *          equal or sit under: the aggregated probes, the OpenAPI index, and everything under `/-` (`/-/version`,
 *          `/-/metrics`), as Encore's gateway keeps its own routes apart from the services'.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09: one API host per product, services private); STA-3827.
 */

/** The fixed names of the gateway Worker. */
export const WORKER_GATEWAY = Object.freeze({
  /** The key of the gateway in a deploy record and in `--only`; no Workers member may use it while a gateway runs. */
  key: "gateway",
  /** The paths the gateway answers itself, before any mount; a mount equal to one, or under one, is refused. */
  reserved: Object.freeze(["/healthz", "/readyz", "/openapi.json", "/-"] as const),
} as const);
