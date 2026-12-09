/**
 * Stackra file contract:
 * Purpose: `codeString`, a string as a JavaScript string literal that is safe to write into generated source: its JSON
 *          form, with `<`, `>` and the line and paragraph separators (U+2028, U+2029) escaped as `\uXXXX`.
 * Boundary: pure. `JSON.stringify` alone escapes quotes, backslashes and control characters, but leaves `<`, `>`,
 *           U+2028 and U+2029 as they are: a value with `</script>` or a separator could end or break the code it is
 *           written into once that code is inlined or served (CodeQL js/bad-code-sanitization, STA-3975). The
 *           escapes are what CodeQL's own advice names; the literal still evaluates to the same string, so generated
 *           files change only for values that hold one of these characters (none of today's specifiers or locales).
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (one declaration per file); STA-3975 (SEC-08, code-scanning triage).
 */

/** Each character `JSON.stringify` leaves unescaped that may still end or break generated code, and its escape. */
const UNSAFE: Readonly<Record<string, string>> = {
  "<": String.raw`\u003C`,
  ">": String.raw`\u003E`,
  "\u2028": String.raw`\u2028`,
  "\u2029": String.raw`\u2029`,
};

/**
 * `value` as a string literal for generated source.
 *
 * @param value - the string to write.
 * @returns its JSON form with `<`, `>`, U+2028 and U+2029 escaped.
 * @example
 * codeString("./lang/en.json"); // "\"./lang/en.json\""
 * codeString("</script>"); // "\"\\u003C/script\\u003E\""
 */
export function codeString(value: string): string {
  return JSON.stringify(value).replaceAll(/[<>\u2028\u2029]/g, (char) => UNSAFE[char] ?? char);
}
