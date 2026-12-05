/**
 * Stackra file contract:
 * Purpose: `fieldErrorsOf(error)`, a zod failure as the `fieldErrors` of an `input_invalid` refusal: each refused
 *          path (`email`, `lines.0.qty`) with the first message zod reports for it, the way the action pipeline
 *          refuses an input that breaks its schema, so a memory driver refuses as the OS does.
 * Boundary: pure. The first issue of a path wins, since zod reports the most basic failure of a field first; an issue
 *           with no path is kept under the empty path.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (the validation category and `fieldErrors`); STA-3298.
 */
import type { ZodError } from "zod";

/**
 * The refused paths of `error` and why.
 *
 * @param error - a zod schema's failure.
 * @returns each path, dot-joined, with its first message.
 * @example
 * fieldErrorsOf(schema.safeParse({ email: "" }).error); // { email: "Enter an email address" }
 */
export function fieldErrorsOf(error: ZodError): Readonly<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.map(String).join(".");
    errors[path] ??= issue.message;
  }
  return errors;
}
