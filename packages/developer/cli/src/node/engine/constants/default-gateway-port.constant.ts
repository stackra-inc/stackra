/**
 * Stackra file contract:
 * Purpose: `DEFAULT_GATEWAY_PORT`, the gateway port the engine's `run` serves on when the root runway names none
 *          (4000): what `stackra dev` records in its session when the dev facts give no gateway port.
 * Boundary: a number only; the engine's default, never a port Stackra chooses.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1); ADR 0296 (decision 1: a port is written once, in the runway).
 */

/** The engine's default gateway port. */
export const DEFAULT_GATEWAY_PORT = 4000;
