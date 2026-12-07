/**
 * Stackra file contract:
 * Purpose: unit tests of `SecretSignerDriver`: a `Signer` whose signatures verify against its public key, which is
 *          derived from the secret's P-256 private key whether the secret is PEM, base64 DER or a JWK; the same secret
 *          gives the same public key in a new instance (a new isolate); the key id is the config's or the secret's
 *          name; an empty secret name, a missing secret, a key that is not P-256 or a JWK whose public point is not its
 *          private key's is refused on first use, naming the secret and never its value, and a fixed secret is read on
 *          the next call.
 * Boundary: test only; Web Crypto in process and the memory `SecretStore`, no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0416; ADR 0173; STA-3542.
 */
import { Signer, verifySignature } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SignerConfig } from "#config/signer.config";
import { MemorySecretStoreDriver } from "#core/drivers/memory-secret-store.driver";
import { SecretSignerDriver } from "#core/drivers/secret-signer.driver";
import { buildConfig } from "#core/functions/build-config.function";

/** What the tests sign. */
const MESSAGE = new TextEncoder().encode("usage summary 2026-12-07");

/** The secret's name. */
const NAME = "USAGE_SIGNING_KEY";

/** A fresh P-256 private key in each secret form. */
async function privateKeyForms(): Promise<{ pem: string; base64: string; jwk: string }> {
  const { privateKey } = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey));
  const base64 = btoa(String.fromCodePoint(...der));
  const lines = base64.match(/.{1,64}/g) ?? [];
  const pem = ["-----BEGIN PRIVATE KEY-----", ...lines, "-----END PRIVATE KEY-----", ""].join("\n");
  const jwk = JSON.stringify(await crypto.subtle.exportKey("jwk", privateKey));
  return { pem, base64, jwk };
}

/** A signer over `secrets`, with `values` for its config. */
function signer(
  secrets: MemorySecretStoreDriver,
  values: Record<string, string> = { secretName: NAME },
) {
  return new SecretSignerDriver(buildConfig(SignerConfig, { values }), secrets);
}

describe("SecretSignerDriver", () => {
  it.each(["pem", "base64", "jwk"] as const)(
    "signs with a %s key, verifiable against the derived public key",
    async (form) => {
      const keys = await privateKeyForms();
      const driver = signer(new MemorySecretStoreDriver().set(NAME, keys[form]));
      expect(driver).toBeInstanceOf(Signer);
      const signature = await driver.sign(MESSAGE);
      const key = await driver.publicKey();
      expect(signature).toMatchObject({ keyId: NAME, algorithm: "ES256" });
      await expect(verifySignature(key, MESSAGE, signature)).resolves.toBe(true);
    },
  );

  it("gives every instance over the same secret the same key, named by the config's key id", async () => {
    const secrets = new MemorySecretStoreDriver().set(NAME, (await privateKeyForms()).pem);
    const first = signer(secrets, { secretName: NAME, keyId: "usage-2026-12" });
    const second = signer(secrets, { secretName: NAME, keyId: "usage-2026-12" });
    expect(await second.publicKey()).toEqual(await first.publicKey());
    const signature = await first.sign(MESSAGE);
    expect(signature.keyId).toBe("usage-2026-12");
    await expect(verifySignature(await second.publicKey(), MESSAGE, signature)).resolves.toBe(true);
  });

  it("refuses an empty secret name on first use", async () => {
    const driver = signer(new MemorySecretStoreDriver(), {});
    await expect(driver.sign(MESSAGE)).rejects.toThrow(/SignerConfig\.secretName/);
  });

  it("refuses a missing secret, then reads it once it is set", async () => {
    const secrets = new MemorySecretStoreDriver();
    const driver = signer(secrets);
    await expect(driver.publicKey()).rejects.toThrow(
      `The secret ${NAME} the signer reads is not set`,
    );
    secrets.set(NAME, (await privateKeyForms()).jwk);
    await expect(driver.publicKey()).resolves.toMatchObject({ keyId: NAME, algorithm: "ES256" });
  });

  it("refuses a JWK whose public point is another key's", async () => {
    const own = JSON.parse((await privateKeyForms()).jwk) as JsonWebKey;
    const other = JSON.parse((await privateKeyForms()).jwk) as JsonWebKey;
    const value = JSON.stringify({ ...own, x: other.x, y: other.y });
    const driver = signer(new MemorySecretStoreDriver().set(NAME, value));
    const refusal = await driver.publicKey().catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(RangeError);
    expect((refusal as Error).message).toBe(
      `The secret ${NAME} is not a P-256 private key (PKCS#8 or JWK)`,
    );
  });

  it.each([
    ["text that is no key", "not-a-key-value"],
    [
      "a P-256 JWK whose members are not key material",
      JSON.stringify({ kty: "EC", crv: "P-256", d: "a", x: "b", y: "c" }),
    ],
    ["a JWK on another curve", JSON.stringify({ kty: "EC", crv: "P-384", d: "a", x: "b", y: "c" })],
    ["a public JWK", JSON.stringify({ kty: "EC", crv: "P-256", x: "b", y: "c" })],
  ])("refuses %s without quoting it", async (_what, value) => {
    const driver = signer(new MemorySecretStoreDriver().set(NAME, value));
    const refusal = await driver.sign(MESSAGE).catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(RangeError);
    expect((refusal as Error).message).toBe(
      `The secret ${NAME} is not a P-256 private key (PKCS#8 or JWK)`,
    );
    expect((refusal as Error).message).not.toContain(value);
  });
});
