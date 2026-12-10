/**
 * Stackra file contract:
 * Purpose: `DeployRunner`, what the deploy stage of `stackra runway up` (STA-3856) calls to run `stackra deploy`: the
 *          deploy's option values by long name (`env`, and in production `confirm`), answered with its exit code.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3856.
 */

/** Runs `stackra deploy` with these option values and resolves with its exit code. */
export type DeployRunner = (values: Readonly<Record<string, string>>) => Promise<number>;
