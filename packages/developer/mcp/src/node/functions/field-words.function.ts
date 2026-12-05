/**
 * Stackra file contract:
 * Purpose: `fieldWords(name)`, a camelCase or snake_case name as lowercase words (`dueAt` is `due at`), the default
 *          doc comment and column comment of a generated field.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */
import { snakeCase } from "@stackra/support";

/**
 * The words of `name`.
 *
 * @example
 * fieldWords("dueAt"); // "due at"
 * fieldWords("order_line"); // "order line"
 */
export function fieldWords(name: string): string {
  return snakeCase(name).replaceAll("_", " ");
}
