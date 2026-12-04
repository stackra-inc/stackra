/**
 * Stackra file contract:
 * Purpose: `ToolOutputFilter`, what one complete output line of a tool becomes before the CLI prints it: the line as it
 *          came, another line in its place, or nothing. `stackra dev` uses one to take the service runtime's own start
 *          banner out of a service's output and print Stackra's API line instead (A48 step C).
 * Boundary: type only; `resolveTool` names a filter for a run and `runProcess` applies it per stream (`filterLines`).
 *           A filter sees each line without its line ending and must return every line it does not mean to change
 *           as it came, so errors and logs pass untouched.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5); plan item A48 (2026-12-04 amendment, step C).
 */

/**
 * Decides one output line: the string to print in its place (the same line to keep it), or `undefined` to drop it.
 * May keep state between lines of one stream (a blank line after a dropped banner line is dropped too).
 */
export type ToolOutputFilter = (line: string) => string | undefined;
