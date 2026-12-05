/**
 * Stackra file contract:
 * Purpose: `RefusalEntry`, one row of `REFUSAL_CATALOGUE`: what a gen refusal or warning code means, written for a
 *          developer or an agent who meets the code and has not read gen's source: a one-line summary, the cause, the
 *          fix in plain words, its phase and its severity.
 * Boundary: a type only. The code is the row's key, and the docs anchor is derived from it (`refusalDocument`), so
 *           neither can drift from the key. The message a run prints still comes from the emit site, which knows the
 *           subject; the entry is the general explanation behind it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22: every refusal has a code, a position and a fix); ADR 0231 (snake_case
 *                     machine codes); STA-3294 question 8 (the published refusal catalogue).
 */
import type { RefusalPhase } from "#core/types/refusal-phase.type";
import type { RefusalSeverity } from "#core/types/refusal-severity.type";

/** One catalogued gen finding, keyed by its code. */
export interface RefusalEntry {
  /** What the code says, in one line. */
  readonly summary: string;

  /** Why gen reports it: the condition it found. */
  readonly cause: string;

  /** What to change so the finding goes away, in words a developer or an agent can act on. */
  readonly fix: string;

  /** The part of a gen run that reports it. */
  readonly phase: RefusalPhase;

  /** How hard it stops a run. */
  readonly severity: RefusalSeverity;
}
