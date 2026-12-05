/**
 * Stackra file contract:
 * Purpose: `holdsQualityGate(text)`, whether a GitHub workflow defines a job named `Quality Gate`, the check an app's
 *          ruleset requires. `stackra gen` uses it twice: a hand-written file at the generated path that still holds
 *          the gate is an error unless the app ejected (a removed marker must not take the gate out of the drift
 *          check), and a gate in another workflow file means the app keeps its gate there, so gen writes no second
 *          one.
 * Boundary: pure; parses the text as YAML and reads `jobs.<id>.name`. A file that does not parse falls back to a line
 *           match of `name: Quality Gate` under a job, so a broken file is never taken for a gate-free one.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the review of STA-3278 (M1 and M3).
 */
import { parse } from "yaml";

/** The job name a ruleset requires. */
const GATE = "Quality Gate";

/** A `name: Quality Gate` line indented under a job, quoted or not. */
const GATE_LINE = /^\s{4}name:\s*["']?Quality Gate["']?\s*(?:#.*)?$/m;

/**
 * Whether the workflow `text` defines a `Quality Gate` job.
 *
 * @param text - a workflow file's text.
 * @example
 * holdsQualityGate("jobs:\n  gate:\n    name: Quality Gate\n"); // true
 */
export function holdsQualityGate(text: string): boolean {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return GATE_LINE.test(text);
  }
  const jobs =
    typeof document === "object" && document !== null
      ? (document as { jobs?: unknown }).jobs
      : undefined;
  if (typeof jobs !== "object" || jobs === null) return false;
  return Object.values(jobs).some(
    (job) => typeof job === "object" && job !== null && (job as { name?: unknown }).name === GATE,
  );
}
