/**
 * Stackra file contract:
 * Purpose: `Decimal`: an exact decimal number in a shape, a model or an option, kept as its decimal text (`"12.50"`,
 *          `"-0.0254"`, `"12345678901234567890.123456789"`), so an amount, a rate or a quantity is never rounded
 *          through a binary float.
 * Boundary: a type only. The number form is checked at compile time so a literal default reads naturally; the full rule
 *           (an optional `-`, digits and an optional fraction, no exponent, sign `+` or spaces) is the generated
 *           schema's, which compiles this type to `@stackra/validation`'s `decimal()`, and a model stores it in a
 *           Postgres `numeric` column through `@stackra/model`'s `ExactDecimalType`. Arithmetic is the caller's
 *           (`@stackra/support`'s `Quantity`, `@stackra/money`'s `Money`); a `number` is never accepted as a decimal.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler maps platform types); ADR 0095 (types are the rules);
 *                     ADR 0133 (decision 2, as amended 2026-11-26: `Decimal` is a type, not a decorator); STA-1414.
 */

/**
 * An exact decimal as its text. Precision and scale are the migration's column (`t.decimal(name, 12, 4)`).
 *
 * @example
 * export class TaxRate extends Model {
 *   rate: Decimal = "0.0500";
 * }
 */
export type Decimal = `${number}`;
