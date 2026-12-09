/**
 * Stackra file contract:
 * Purpose: `CURRENCIES`, the ISO 4217 currencies that have minor units, each mapped to its exponent: the one table
 *          `CurrencyCode`, `Money` and the codecs read. It is `@stackra/contracts`' `CURRENCY_EXPONENTS` (STA-3932), the
 *          same frozen object, so gen evaluates a `Money.*` default over the same table without installing this package.
 * Boundary: a re-export under this package's own name; the rows and their rules live in contracts.
 * Runtime: isomorphic
 * Governing contract: ADR 0220 (decision 2: the ISO 4217 exponent, KWD and BHD three digits, JPY none); ADR 0127
 *                     (money in commerce).
 */
export { CURRENCY_EXPONENTS as CURRENCIES } from "@stackra/contracts";
