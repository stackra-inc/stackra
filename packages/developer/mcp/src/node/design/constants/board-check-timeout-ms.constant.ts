/**
 * Stackra file contract:
 * Purpose: `BOARD_CHECK_TIMEOUT_MS`, how long one run of the project's compiler may take in the board check before it
 *          is stopped and reported as an `environment` error. `design_check` runs inside the `stackra mcp` server, and
 *          the compiler runs synchronously there, so a compiler that hangs would otherwise hang the server with it
 *          (its abort signal included) for as long as it hangs.
 * Boundary: data only; `checkBoards` takes `timeoutMs` to change it for one check.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** Five minutes: a large project's full type check fits, a hung compiler does not hold the server for long. */
export const BOARD_CHECK_TIMEOUT_MS = 300_000;
