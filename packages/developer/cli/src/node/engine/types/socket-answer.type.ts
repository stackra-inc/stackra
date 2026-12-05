/**
 * Stackra file contract:
 * Purpose: `SocketAnswer`, what `socketAnswers` says about a unix socket: `yes` (a process accepts connections),
 *          `no` (no socket file, or a file no process holds) or `unknown` (any other error, or no answer in time).
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10, risk R2).
 */

/** A listener, none, or cannot be told. */
export type SocketAnswer = "yes" | "no" | "unknown";
