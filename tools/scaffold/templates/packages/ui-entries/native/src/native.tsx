/**
 * Stackra file contract:
 * Purpose: the `./native` entry of {{PACKAGE}}: `register(app)`, which the mobile line calls once when it starts
 *          (the app's root runway lists this package in `mobile.<app>.packages`, and the build writes it into the
 *          line's product modules). It adds the example screen `{{NAME}}`, titled in every language the package has.
 * Boundary: registers only; the screen draws itself, in the design system's language. A hand-written entry the
 *           package.json export names, so no barrel re-exports it (STA-339).
 * Runtime: react-native
 * Governing contract: ADR 0436 (decision 2); ADR 0439 (decision 2).
 */
import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";
import type { MobileApp } from "#core/types/mobile-app.type";
import { {{PASCAL}}Screen } from "#native/{{NAME}}-screen/{{NAME}}-screen";

/**
 * Registers the example screen.
 *
 * @example
 * register(app); // the mobile line calls it
 */
export default function register(app: MobileApp): void {
  app.screen({
    // The package name: lower-case letters, digits and hyphens, as the line requires of a screen name.
    name: "{{NAME}}",
    // One title per language, so the home list and the header read the device's language (`en` is the fallback).
    title: Object.fromEntries(
      Object.entries({{CONSTANT}}_MESSAGES).map(([language, words]) => [language, words.title]),
    ),
    component: {{PASCAL}}Screen,
  });
}
