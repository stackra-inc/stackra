/**
 * Stackra file contract:
 * Purpose: `refusedFieldsOf(error)`, the refused fields of a server's `input_invalid` refusal (its `fieldErrors`: each
 *          path with why), or undefined for any other error, so a kit page puts a server's field refusals on its
 *          fields and keeps its alert for everything else (STA-3298).
 * Boundary: pure; it reads the refusal's code and fields structurally, since a client's rebuilt error carries only
 *           the envelope's fields, not the `InputInvalidError` class.
 * Runtime: browser
 * Governing contract: ADR 0140 (the validation category and `fieldErrors`); STA-3298.
 */

/**
 * The refused fields of an `input_invalid` refusal.
 *
 * @param error - what a port call rejected with.
 * @returns each refused path with its message, or undefined when the error is not an `input_invalid` refusal.
 * @example
 * refusedFieldsOf({ code: "input_invalid", fieldErrors: { email: "Taken" } }); // { email: "Taken" }
 */
export function refusedFieldsOf(error: unknown): Readonly<Record<string, string>> | undefined {
  const refusal = error as { readonly code?: unknown; readonly fieldErrors?: unknown } | null;
  if (refusal?.code !== "input_invalid" || typeof refusal.fieldErrors !== "object")
    return undefined;
  return (refusal.fieldErrors ?? undefined) as Readonly<Record<string, string>> | undefined;
}
