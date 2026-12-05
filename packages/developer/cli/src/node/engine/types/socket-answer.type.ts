/**
 * Stackra file contract:
 * Purpose: `SocketAnswer`, what `socketAnswers` says about a unix socket: `yes` (a process accepts connections), `no`
 *          (no socket file), `refused` (the file is there but nothing accepts: a daemon that died, or one being
 *          replaced, whose successor is not listening yet) or `unknown` (any other error, or no answer in time).
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10, risk R2; review
 *                     H1: a refused socket may be a daemon restarting).
 */

/** A listener, no socket, a socket nothing accepts on, or cannot be told. */
export type SocketAnswer = "yes" | "no" | "refused" | "unknown";
