/**
 * Stackra file contract:
 * Purpose: `problemOf(error, docs, redact)`, any thrown value as a `Problem`: its message is the title, and its own
 *          `why`, `hint`, `fix`, `docs` and `detail` fields (a `CommandError`'s, a `UsageError`'s hint) fill the rest;
 *          the command's docs link stands in when the error has none. Every text field, the title too, passes
 *          `redact`, so a secret value of the run never reaches the problem box or the `--json` error; and when
 *          redaction changes the error's message, stack or a cause's, the problem carries a redacted copy of the chain
 *          (what `--verbose` prints) instead of the error itself.
 * Boundary: pure; reads only string fields, so an error with none still renders in the same box.
 * Runtime: isomorphic
 * Governing contract: STA-1966 spec FR-011; ADR 0147 (amendment 2026-12-09, STA-3957: the title is redacted).
 */
import type { Problem } from "#contracts/types/problem.type";

/** The fields a problem may take from an error. */
const FIELDS = ["why", "hint", "fix", "docs", "detail"] as const;

/** How many causes deep the redacted copy goes, as `renderCauses` prints. */
const MAX_CAUSES = 10;

/** `error` and its causes with `redact` applied to each message and stack; `error` itself when nothing changes. */
function redactedChain(error: unknown, redact: (text: string) => string, depth = 0): unknown {
  if (depth >= MAX_CAUSES) return error;
  if (!(error instanceof Error))
    return error === undefined || typeof error === "object" ? error : redact(String(error));
  const message = redact(error.message);
  const stack = error.stack === undefined ? undefined : redact(error.stack);
  const cause = redactedChain(error.cause, redact, depth + 1);
  if (message === error.message && stack === error.stack && cause === error.cause) return error;
  const copy = new Error(message, cause === undefined ? undefined : { cause });
  copy.name = error.name;
  if (stack !== undefined) copy.stack = stack;
  return copy;
}

/**
 * The problem of `error`.
 *
 * @param error - any thrown value.
 * @param docs - the command's docs link, used when the error names none.
 * @param redact - hides the run's secret values in every text field; none hidden when absent.
 * @example
 * problemOf(new Error("login failed for s3cret"), undefined, hide).title; // "login failed for [redacted]"
 */
export function problemOf(
  error: unknown,
  docs?: string,
  redact: (text: string) => string = (text) => text,
): Problem {
  const source =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const problem: Record<string, unknown> = {
    title: redact(error instanceof Error ? error.message : String(error)),
    error: redactedChain(error, redact),
  };
  for (const field of FIELDS)
    if (typeof source[field] === "string") problem[field] = redact(source[field]);
  if (problem["docs"] === undefined && docs !== undefined) problem["docs"] = docs;
  return problem as unknown as Problem;
}
