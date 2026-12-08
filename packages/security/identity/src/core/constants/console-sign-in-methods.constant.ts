/**
 * Stackra file contract:
 * Purpose: `CONSOLE_SIGN_IN_METHODS`, the authentication methods (`amr`, RFC 8176) an operator or staff console takes
 *          (STA-3699): the emailed one-time code, which the identity provider reports as `otp`. An external provider's
 *          sign-in (Google, GitHub, Apple) carries none of them, so `ConsoleBffService` refuses it.
 * Boundary: a module-level constant, deliberately not a setting: a console that must stay email-code only cannot be
 *           widened by a stray configuration value. A product that needs another method subclasses
 *           `ConsoleBffService` in code, where review sees it.
 * Runtime: isomorphic
 * Governing contract: STA-3699; RFC 8176 section 2 (`otp`).
 */

/** The `amr` values a console sign-in must carry one of. */
export const CONSOLE_SIGN_IN_METHODS: readonly string[] = ["otp"];
