/**
 * Stackra file contract:
 * Purpose: `EasPreflightFinding`, one result of the non-interactive EAS preflight (`easPreflight`, STA-3701): which
 *          step of the sequence it is, whether it blocks the job (`error`) or is a reminder (`note`), what is missing
 *          and how to fix it.
 * Boundary: type only; names and ids, never a secret (the App Store Connect key is checked by where it is linked, never
 *           read).
 * Runtime: isomorphic
 * Governing contract: STA-3701; ADR 0482 (EAS submit).
 */
import type { EasSequenceStep } from "#core/enums/eas-sequence-step.enum";

/** One preflight finding. */
export type EasPreflightFinding = {
  /** The step of the sequence (`EAS_SEQUENCE`). */
  readonly step: EasSequenceStep;
  /** `error` stops `eas build` or `eas submit` before it starts; `note` is printed and the job goes on. */
  readonly level: "error" | "note";
  /** What is missing or changed. */
  readonly message: string;
  /** How to fix it. */
  readonly fix: string;
};
