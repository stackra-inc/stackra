/**
 * Stackra file contract:
 * Purpose: `SYSTEM_TOOLS`, the absolute places of the read-only status tools the engine and dev session checks run
 *          (`lsof`, `ps`), on macOS and Linux, tried in order; never a lookup through `PATH`, which under pnpm puts
 *          `node_modules/.bin` first, where a dependency's bin could fake the answer (re-review residual).
 * Boundary: data only; `statusOutput` runs the first that exists, and a tool found in none reads as "cannot be told".
 * Runtime: node
 * Governing contract: STA-3299 (re-review); amendment 2026-12-04 loop 1, step 5.
 */

/** Each tool's absolute candidates: macOS first, then the Linux distributions' places. */
export const SYSTEM_TOOLS: Readonly<Record<"lsof" | "ps", readonly string[]>> = Object.freeze({
  lsof: ["/usr/sbin/lsof", "/usr/bin/lsof", "/bin/lsof"],
  ps: ["/bin/ps", "/usr/bin/ps"],
});
