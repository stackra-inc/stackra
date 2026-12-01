/**
 * Stackra file contract:
 * Purpose: `provideEncoreSecrets`, what the generated `stackra-encore/<member>/secrets.ts` calls with Encore's
 *          `secret("<name>")` readers, keyed by the `@Secret` name each one answers, so the `encore` `SecretStore`
 *          driver reads them without this package importing `encore.dev` (ADR 0124).
 * Boundary: replaces what an earlier call provided; keeps the readers only, never calls one, so nothing is read before a
 *           config asks. A key that is not a SCREAMING_SNAKE secret name is refused.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (secrets by name, values never read here); ADR 0124 (Encore is generated); ADR 0231
 *                     (secret names); STA-2935.
 */
import { ENCORE_SECRETS } from "#core/constants/encore-secrets.constant";

/** A secret name: SCREAMING_SNAKE words, as `@Secret` takes it. */
const SECRET_NAME = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

/**
 * Hands the Encore secret readers of a service to the `encore` secret store.
 *
 * @param readers - each `@Secret` name to the Encore secret that holds it (`secret("StripeSecretKey")` may answer
 *                  `STRIPE_SECRET_KEY` when the name was adopted from an existing app).
 * @throws TypeError when a key is not a SCREAMING_SNAKE secret name or a reader is not a function.
 * @example
 * // stackra-encore/commerce/secrets.ts (generated)
 * provideEncoreSecrets({ STRIPE_SECRET_KEY: secret("STRIPE_SECRET_KEY") });
 */
export function provideEncoreSecrets(readers: Readonly<Record<string, () => string>>): void {
  const map = new Map<string, () => string>();
  for (const [name, reader] of Object.entries(readers)) {
    if (!SECRET_NAME.test(name))
      throw new TypeError(
        `provideEncoreSecrets: "${name}" is not a secret name; a secret name is SCREAMING_SNAKE`,
      );
    if (typeof reader !== "function")
      throw new TypeError(`provideEncoreSecrets: the reader of ${name} is not a function`);
    map.set(name, reader);
  }
  ENCORE_SECRETS.readers = map;
}
