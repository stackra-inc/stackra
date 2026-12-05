/**
 * Stackra file contract:
 * Purpose: `fieldMessageOf(error, value, words, t)`, the message a kit form shows under a field its schema handle
 *          refused (STA-3298): a server's message as it came (a `tenancy::` key translated), else the host's words for an empty field (`required`)
 *          or a malformed one (`invalid`), else the schema's own message, a `tenancy::forms.*` key translated into the
 *          active language (review L7), so an Arabic screen never shows English.
 * Boundary: pure apart from the `t` it is given; the error is react-hook-form's field error (`type` "server" for one a
 *           page set from a refusal). A message that is not a `tenancy::` key is shown as written.
 * Runtime: browser
 * Governing contract: STA-3298; ADR 0504 (decision 4: the words are the host's); ADR 0080; WCAG 2.2 SC 3.3.1.
 */

/** The prefix of this package's catalogue keys. */
const KEY_PREFIX = "tenancy::";

/**
 * A message in the active language when it is a `tenancy::` key, else as written.
 *
 * @param message - the message, if any.
 * @param t - translates a catalogue key.
 * @returns the words to show.
 */
function translated(message: string | undefined, t: (key: string) => string): string | undefined {
  return message?.startsWith(KEY_PREFIX) === true ? t(message) : message;
}

/**
 * The message under a refused field.
 *
 * @param error - the field's error, if it has one.
 * @param value - the field's current value.
 * @param words - the host's words for an empty and a malformed field; each optional.
 * @param t - translates a catalogue key in the active language.
 * @returns the message, or undefined when the field holds.
 * @example
 * fieldMessageOf({ type: "too_small", message: "tenancy::forms.email_required" }, "", {}, t); // "Enter an email address"
 */
export function fieldMessageOf(
  error: { readonly type?: string; readonly message?: string } | undefined,
  value: unknown,
  words: { readonly required?: string | undefined; readonly invalid?: string | undefined },
  t: (key: string) => string,
): string | undefined {
  if (error === undefined) return undefined;
  // A server's own words show as they came; a `tenancy::` key (a memory driver reuses the schema) is translated, so
  // a raw key never reaches a person (re-review N2).
  if (error.type === "server") return translated(error.message, t);
  // Empty and malformed are told apart by the value, so the host's two phrases each land where they fit.
  const isEmpty = (typeof value === "string" ? value : String(value ?? "")).trim() === "";
  const host = isEmpty ? words.required : words.invalid;
  if (host !== undefined) return host;
  return translated(error.message, t);
}
