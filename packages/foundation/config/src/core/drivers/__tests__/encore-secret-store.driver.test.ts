/**
 * Stackra file contract:
 * Purpose: unit tests of `EncoreSecretStoreDriver` and `provideEncoreSecrets`: the driver is the `SecretStore` port,
 *          answers each `@Secret` name from the Encore reader provided for it (read on every `get`, so a refreshed value
 *          is answered), reads a name with no reader, an empty value and a reader that throws as missing, never lets a
 *          value reach an error, and a later provide replaces an earlier one; a bad name or reader is refused.
 * Boundary: test only; the readers stand in for Encore's `secret("<name>")`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0173; STA-2935.
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { SecretStore } from "#contracts/ports/secret-store.port";
import { EncoreSecretStoreDriver } from "#core/drivers/encore-secret-store.driver";
import { provideEncoreSecrets } from "#core/functions/provide-encore-secrets.function";

/** A made-up value that must never reach an error or a serialisation. */
const CANARY = "sk_canary_2935";

describe(EncoreSecretStoreDriver, () => {
  afterEach(() => {
    provideEncoreSecrets({});
  });

  it("answers each provided name from its reader, on every read", () => {
    let current = CANARY;
    provideEncoreSecrets({ STRIPE_SECRET_KEY: () => current });
    const store = new EncoreSecretStoreDriver();
    expect(store).toBeInstanceOf(SecretStore);
    expect(store.get("STRIPE_SECRET_KEY")).toBe(CANARY);
    current = `${CANARY}_rotated`;
    expect(store.get("STRIPE_SECRET_KEY")).toBe(`${CANARY}_rotated`);
    expect(JSON.stringify(store)).not.toContain(CANARY);
  });

  it("reads an unknown name, an empty value and a throwing reader as missing", () => {
    provideEncoreSecrets({
      EMPTY_SECRET: () => "",
      UNSET_SECRET: () => {
        throw new Error(`secret UNSET_SECRET is not set (${CANARY})`);
      },
    });
    const store = new EncoreSecretStoreDriver();
    expect(store.get("NOT_DECLARED")).toBeUndefined();
    expect(store.get("EMPTY_SECRET")).toBeUndefined();
    expect(store.get("UNSET_SECRET")).toBeUndefined();
  });

  it("answers nothing before the generated secrets file provides readers", () => {
    expect(new EncoreSecretStoreDriver().get("STRIPE_SECRET_KEY")).toBeUndefined();
  });

  it("replaces an earlier provide", () => {
    provideEncoreSecrets({ FIRST_SECRET: () => "one" });
    provideEncoreSecrets({ SECOND_SECRET: () => "two" });
    const store = new EncoreSecretStoreDriver();
    expect(store.get("FIRST_SECRET")).toBeUndefined();
    expect(store.get("SECOND_SECRET")).toBe("two");
  });
});

describe(provideEncoreSecrets, () => {
  it("refuses a name that is not SCREAMING_SNAKE and a reader that is not a function", () => {
    expect(() => provideEncoreSecrets({ stripeKey: () => "x" })).toThrow(TypeError);
    expect(() => provideEncoreSecrets({ STRIPE_KEY: CANARY as unknown as () => string })).toThrow(
      /STRIPE_KEY is not a function/,
    );
    try {
      provideEncoreSecrets({ STRIPE_KEY: CANARY as unknown as () => string });
    } catch (error) {
      expect(String(error)).not.toContain(CANARY);
    }
  });
});
