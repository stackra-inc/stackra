/**
 * Stackra file contract:
 * Purpose: `WorkerVars`, what `workerVarsOf` answers for one Worker member: the non-secret vars its version is
 *          uploaded with (name and value, sorted by name), the refusals of a declared var with no value, and the
 *          warnings of a required config name the member's code reads that this deploy passes nowhere.
 * Boundary: type only; a var is a non-secret value (ADR 0173: vars are public), so values may be held here.
 * Runtime: node
 * Governing contract: STA-3696; ADR 0173.
 */
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** The vars of one Worker member's deploy, and what is wrong with them. */
export type WorkerVars = {
  /** Each var the upload passes (`--var NAME:value`), sorted by name. */
  readonly values: readonly (readonly [name: string, value: string])[];
  /** A declared var with no value, or a deploy-time reference the job cannot resolve: the deploy stops. */
  readonly issues: readonly RunwayIssue[];
  /** A required config name the code reads and no var, secret or store binding passes: printed, not refused. */
  readonly warnings: readonly string[];
};
