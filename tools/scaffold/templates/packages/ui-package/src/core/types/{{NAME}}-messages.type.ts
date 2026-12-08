/**
 * Stackra file contract:
 * Purpose: `{{PASCAL}}Messages`, the words of {{PACKAGE}}'s example parts in one language: the console page, the
 *          landing section and the mobile screen, and the link labels the entries register.
 * Boundary: type only; `{{CONSTANT}}_MESSAGES` holds one per language. Replace the words, keep every language.
 * Runtime: isomorphic
 * Governing contract: ADR 0268 (R15: no user-facing string in code paths); ADR 0080 (English and Arabic first).
 */

/** The example parts' words in one language. */
export type {{PASCAL}}Messages = {
  /** The name the entries register: the console navigation label, the landing header link, the screen title. */
  readonly title: string;
  /** The console page's body. */
  readonly consoleBody: string;
  /** The landing section's body. */
  readonly landingBody: string;
  /** The mobile screen's body. */
  readonly nativeBody: string;
};
