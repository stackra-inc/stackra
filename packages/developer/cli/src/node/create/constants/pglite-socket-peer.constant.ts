/**
 * Stackra file contract:
 * Purpose: `PGLITE_SOCKET_PEER`, the PGlite version the `@electric-sql/pglite-socket` pin of `WORKERS_DEV_CATALOGS`
 *          declares as its exact peer. Each pglite-socket release pins one PGlite (0.2.18 pins 0.5.15, 0.3.2 pins
 *          0.6.2), so the socket server cannot move on its own: a test holds this value equal to this repository's
 *          PGlite catalog pin, and a PGlite bump fails there until a matching pglite-socket is picked (STA-3707).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: versions policy (catalogs, exact pins); STA-3707.
 */

/** The PGlite version `@electric-sql/pglite-socket` 0.2.18 declares as its exact peer. */
export const PGLITE_SOCKET_PEER = "0.5.15";
