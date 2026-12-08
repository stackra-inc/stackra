/**
 * Stackra file contract:
 * Purpose: the `./console` entry of {{PACKAGE}}: `register(shell)`, which the console line calls once when it
 *          loads this package (the app's root runway lists it in `surfaces.console.packages`). It adds the example
 *          page under `/{{NAME}}` and its navigation link, labelled in the page's language.
 * Boundary: registers only; the page draws itself. A hand-written entry the package.json export names, so no barrel
 *           re-exports it (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 2 and 4, amendment of 2026-12-04); ADR 0164.
 */
import { {{CAMEL}}MessagesFor } from "#core/functions/{{NAME}}-messages-for.function";
import type { ConsoleShell } from "#core/types/console-shell.type";
import { {{PASCAL}}ConsolePage } from "#react/{{NAME}}-console-page/{{NAME}}-console-page";

/**
 * Registers the console page and its link.
 *
 * @example
 * register(shell); // the console line calls it
 */
export default function register(shell: ConsoleShell): void {
  const messages = {{CAMEL}}MessagesFor(shell.record.locales.default);
  shell.route({ path: "{{NAME}}", element: <{{PASCAL}}ConsolePage /> });
  shell.nav({ label: messages.title, path: "/{{NAME}}" });
}
