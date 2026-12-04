/**
 * Stackra file contract:
 * Purpose: `STACKRA_LINE_DEV`, where `stackra dev` serves a Stackra line's console: the loopback address only (the
 *          one-time sign-in code is refused anywhere else) and the line's default port, the same the line's own
 *          `pnpm dev` uses (templates/console `package.json`).
 * Boundary: constant only; a default, read by `planDevSurface`.
 * Runtime: node
 * Governing contract: ADR 0515 (decisions 4 and 5).
 */

/** The address and port of a Stackra line's console in development. */
export const STACKRA_LINE_DEV = {
  /** The loopback address the console listens on; the one-time sign-in code is refused on any other address. */
  host: "127.0.0.1",

  /** The console's default port, the same one the line's own `pnpm dev` uses (templates/console). */
  port: 3710,
} as const;
