/**
 * Stackra file contract:
 * Purpose: `fieldMessageOf(error, value, words)`, the message a kit form shows under a field its schema handle refused
 *          (STA-3298): a server's message as it came, else the host's words for an empty field (`required`) or a
 *          malformed one (`invalid`), else the schema's own English fallback.
 * Boundary: pure; the error is react-hook-form's field error (`type` "server" for one a page set from a refusal).
 * Runtime: browser
 * Governing contract: STA-3298; ADR 0504 (decision 4: the words are the host's); WCAG 2.2 SC 3.3.1.
 */

/**
 * The message under a refused field.
 *
 * @param error - the field's error, if it has one.
 * @param value - the field's current value.
 * @param words - the host's words for an empty and a malformed field; each optional.
 * @returns the message, or undefined when the field holds.
 * @example
 * fieldMessageOf({ type: "invalid_format", message: "Enter a valid email address" }, "x", { invalid: "Not an address" });
 * // "Not an address"
 */
export function fieldMessageOf(
  error: { readonly type?: string; readonly message?: string } | undefined,
  value: unknown,
  words: { readonly required?: string | undefined; readonly invalid?: string | undefined },
): string | undefined {
  if (error === undefined) return undefined;
  if (error.type === "server") return error.message;
  // Empty and malformed are told apart by the value, so the host's two phrases each land where they fit.
  const isEmpty = (typeof value === "string" ? value : String(value ?? "")).trim() === "";
  return (isEmpty ? words.required : words.invalid) ?? error.message;
}
