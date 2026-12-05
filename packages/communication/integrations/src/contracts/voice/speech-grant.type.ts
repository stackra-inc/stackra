/**
 * Stackra file contract:
 * Purpose: `SpeechGrant`, the opaque mark `SpeechService` puts on every request it hands a speech driver, after it has
 *          checked the session's facts and while it meters the stream.
 * Boundary: a branded type only: code outside this package cannot write one (the brand is a unique symbol it never
 *           exports), and the kit's drivers refuse a request without a minted grant (`assertSpeechGrant`), so loading
 *           a driver straight from the `ConnectionStore` skips nothing. Tests and the bake-off mint one from
 *           `@stackra/integrations/testing`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0305 (rules 10 and 12).
 */

/** The brand only this package's mint can write. */
declare const SPEECH_GRANT: unique symbol;

/** A request's proof that `SpeechService` checked and meters it. */
export interface SpeechGrant {
  /** The brand that only this package can write, so no other code can build one by hand. */
  readonly [SPEECH_GRANT]: true;
}
