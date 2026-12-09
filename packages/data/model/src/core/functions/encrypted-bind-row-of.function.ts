/**
 * Stackra file contract:
 * Purpose: `encryptedBindRowOf`, which reads whether a model's encrypted values are bound to their row
 *          (`HasEncryptedFields({ bindRow })`), so `EncryptedFieldsSubscriber` and `EncryptedFieldsResealService` add
 *          the row's primary key to each value's cipher context (STA-3977 F5).
 * Boundary: reads the trait registry through `traitsOf`; never instantiates the model.
 * Runtime: isomorphic
 * Governing contract: ADR 0096 (consequence: the trait registry); ADR 0476 (as amended 2026-12-09: the row binding);
 *                     STA-3977 (F5 of the 9 December security audit).
 */
import { traitsOf } from "#core/functions/traits-of.function";

/**
 * The row binding of `type`'s encrypted fields.
 *
 * @returns `true` when each value is bound to its row, `"migrating"` while values sealed before the binding still
 *          open, and `false` for a model whose values are not bound to the row, or without the trait.
 * @example
 * encryptedBindRowOf(Card); // true
 */
export function encryptedBindRowOf(type: object): boolean | "migrating" {
  const trait = traitsOf(type).find((record) => record.name === "has_encrypted_fields");
  const bindRow = trait?.options["bindRow"];
  return bindRow === true || bindRow === "migrating" ? bindRow : false;
}
