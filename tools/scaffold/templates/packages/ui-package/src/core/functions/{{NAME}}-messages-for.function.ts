/**
 * Stackra file contract:
 * Purpose: `{{CAMEL}}MessagesFor(locale)`, the example parts' words for a locale tag: its base language's (`ar-EG`
 *          reads `ar`), else English.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0268 (R15); ADR 0080.
 */
import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";
import type { {{PASCAL}}Messages } from "#core/types/{{NAME}}-messages.type";

/**
 * The words for `locale`.
 *
 * @example
 * {{CAMEL}}MessagesFor("ar-EG").title;
 */
export function {{CAMEL}}MessagesFor(locale: string): {{PASCAL}}Messages {
  const base = locale.toLowerCase().split(/[-_]/)[0] ?? "en";
  return {{CONSTANT}}_MESSAGES[base] ?? ({{CONSTANT}}_MESSAGES["en"] as {{PASCAL}}Messages);
}
