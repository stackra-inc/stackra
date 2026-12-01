/**
 * Stackra file contract:
 * Purpose: the `encore` driver of the `SecretStore` port (config `secrets.store: encore`): a service on Encore reads
 *          each `@Secret` value from the Encore secret the generated `secrets.ts` declared for it, so a value set with
 *          `encore secret set` (or synced there by runway) reaches the config.
 * Boundary: imports no `encore.dev` (ADR 0124): it reads the readers `provideEncoreSecrets` was handed. Each `get` calls
 *           the reader, so Encore's refreshed value is the one answered. A name with no reader, an empty value (what
 *           Encore answers locally for an unset secret) and a reader that throws (an unset secret in the cloud) all read
 *           as missing; the thrown error is dropped, never surfaced, so no message can carry a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (nobody reads a value; secrets by name); ADR 0124 (Encore is generated); ADR 0294
 *                     (decision 16); STA-2935.
 */
import { Driver } from "@stackra/container";

import { SecretStore } from "#contracts/ports/secret-store.port";
import { ENCORE_SECRETS } from "#core/constants/encore-secrets.constant";

/**
 * Reads secrets from Encore.
 *
 * @example
 * // runway.yaml: config.secrets.store: encore
 * new EncoreSecretStoreDriver().get("STRIPE_SECRET_KEY"); // the Encore secret's value, or undefined when unset
 */
export class EncoreSecretStoreDriver extends Driver(SecretStore) {
  /**
   * See `SecretStore.get`: the current value of `name`, or `undefined` when the service declares no Encore secret for
   * it or the secret is not set.
   */
  get(name: string): string | undefined {
    const reader = ENCORE_SECRETS.readers.get(name);
    if (reader === undefined) return undefined;
    let value: string;
    try {
      value = reader();
    } catch {
      // Encore throws for a secret that is not set in a cloud environment; the port answers that as missing.
      return undefined;
    }
    return value === "" ? undefined : value;
  }
}
