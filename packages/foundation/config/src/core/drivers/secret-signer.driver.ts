/**
 * Stackra file contract:
 * Purpose: the `secret` driver of @stackra/contracts' `Signer` port: ES256 signatures with an ECDSA P-256 private key
 *          held as a secret (a Worker secret or a Cloudflare Secrets Store binding on Workers, Encore or AWS secrets
 *          elsewhere), imported once through Web Crypto. It is the signer of a runtime with no KMS, so a service on
 *          Workers signs its usage summaries, audit checkpoints and export manifests with a key that outlives the
 *          isolate.
 * Boundary: reads the key only through the bound `SecretStore`, by the name `SignerConfig.secretName` gives, so the
 *           runtime decides where secrets live and this driver never knows. The secret is a PKCS#8 private key (PEM, or
 *           its base64 DER) or a P-256 private JWK. The private key is imported non-extractable and the public key is
 *           derived from it (PKCS#8) or taken from the JWK and proven to match it by signing and verifying a probe
 *           before first use, so `publicKey()` always verifies this signer's signatures. Nothing is read at construction: an empty secret name, a
 *           missing secret or a key that is not P-256 is refused on first use with an error that names the secret,
 *           never its value; a failed import is not cached, so a fixed secret is read on the next call. The key id is
 *           `SignerConfig.keyId`, or the secret's name when empty.
 * Runtime: isomorphic
 * Governing contract: ADR 0416; ADR 0212 (decision 3); ADR 0173 (nobody reads a value: only the driver holds the key);
 *                     ADR 0263 (a driver is named by its file: `secret`); wave 3 plan (2026-12-07, Billing: signing
 *                     of usage summaries); STA-3542.
 */
import { Driver } from "@stackra/container";
import { MemorySignerDriver, Signer } from "@stackra/contracts";
import type { Signature, SignerPublicKey } from "@stackra/contracts";

import type { SignerConfig } from "#config/signer.config";
import type { SecretStore } from "#contracts/ports/secret-store.port";

/** The Web Crypto algorithm of ES256. */
const ES256 = { name: "ECDSA", namedCurve: "P-256" } as const;

/** A P-256 private key as a JWK, with every member the import needs. */
interface P256PrivateJwk {
  readonly kty: "EC";
  readonly crv: "P-256";
  /** The private scalar, base64url. */
  readonly d: string;
  /** The public point's x, base64url. */
  readonly x: string;
  /** The public point's y, base64url. */
  readonly y: string;
}

/** The armour lines and whitespace a PEM private key carries around its base64 body. */
const PEM_ARMOUR = /-----(BEGIN|END) [A-Z ]*PRIVATE KEY-----|\s+/g;

/** The Web Crypto parameters of an ES256 signature: ECDSA over SHA-256. */
const ES256_SIGN = { name: "ECDSA", hash: "SHA-256" } as const;

/** What the key pair check signs: any fixed bytes do, it is never kept or sent. */
const PAIR_PROBE = new TextEncoder().encode("stackra secret signer key pair check");

/**
 * Signs with a P-256 key read from a secret.
 *
 * @example
 * const signer = new SecretSignerDriver(buildConfig(SignerConfig, { values: { secretName: "USAGE_SIGNING_KEY" } }), secrets);
 * const signature = await signer.sign(bytes);
 */
export class SecretSignerDriver extends Driver(Signer) {
  /** The secret's name and the id signatures name. */
  private readonly config: SignerConfig;

  /** Where the secret is read from. */
  private readonly secrets: SecretStore;

  /** The contracts driver over the imported key pair, once imported. */
  private delegate: Promise<MemorySignerDriver> | undefined;

  /**
   * @param config - the secret's name and the id signatures name.
   * @param secrets - the runtime's secret store.
   */
  constructor(config: SignerConfig, secrets: SecretStore) {
    super();
    this.config = config;
    this.secrets = secrets;
  }

  /**
   * The secret as a P-256 private JWK: parsed when it is one, otherwise imported as PKCS#8 (PEM or base64 DER) and
   * exported once, only inside this call, to read its public point.
   *
   * @throws RangeError naming the secret, never its value, when it is not a P-256 private key.
   */
  private static async privateJwk(value: string, secretName: string): Promise<P256PrivateJwk> {
    const refused = SecretSignerDriver.notAKey(secretName);
    let jwk: JsonWebKey;
    try {
      if (value.startsWith("{")) jwk = JSON.parse(value) as JsonWebKey;
      else {
        const der = Uint8Array.from(
          atob(value.replaceAll(PEM_ARMOUR, "")),
          (char) => char.codePointAt(0) ?? 0,
        );
        const key = await globalThis.crypto.subtle.importKey("pkcs8", der, ES256, true, ["sign"]);
        jwk = await globalThis.crypto.subtle.exportKey("jwk", key);
      }
    } catch {
      // the parse or import error may quote the input, so it never travels on
      throw refused;
    }
    if (jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d || !jwk.x || !jwk.y) throw refused;
    return { kty: "EC", crv: "P-256", d: jwk.d, x: jwk.x, y: jwk.y };
  }

  /**
   * The refusal of a secret that is not a P-256 private key; it names the secret, never its value.
   *
   * @param secretName - the secret's name, as `SignerConfig.secretName` gives it.
   */
  private static notAKey(secretName: string): RangeError {
    return new RangeError(`The secret ${secretName} is not a P-256 private key (PKCS#8 or JWK)`);
  }

  /**
   * A detached ES256 signature of `message`.
   *
   * @throws RangeError when no secret is configured or set, or it is not a P-256 private key.
   */
  async sign(message: Uint8Array): Promise<Signature> {
    return (await this.signer()).sign(message);
  }

  /**
   * The public key a verifier checks this signer's signatures with, derived from the secret's private key.
   *
   * @throws RangeError when no secret is configured or set, or it is not a P-256 private key.
   */
  async publicKey(): Promise<SignerPublicKey> {
    return (await this.signer()).publicKey();
  }

  /** The delegate, importing the key on first use; a failed import is dropped so the next call reads again. */
  private signer(): Promise<MemorySignerDriver> {
    this.delegate ??= this.importKey().catch((error: unknown) => {
      this.delegate = undefined;
      throw error;
    });
    return this.delegate;
  }

  /** Reads the secret and imports it as an ES256 key pair whose private half cannot be exported. */
  private async importKey(): Promise<MemorySignerDriver> {
    const { secretName, keyId } = this.config;
    if (secretName === "")
      throw new RangeError(
        "The secret signer needs SignerConfig.secretName, the secret that holds its key",
      );
    const value = this.secrets.get(secretName);
    if (value === undefined || value.trim() === "")
      throw new RangeError(`The secret ${secretName} the signer reads is not set`);
    const jwk = await SecretSignerDriver.privateJwk(value.trim(), secretName);
    const { subtle } = globalThis.crypto;
    let privateKey: CryptoKey;
    let publicKey: CryptoKey;
    let paired: boolean;
    try {
      privateKey = await subtle.importKey("jwk", { ...jwk }, ES256, false, ["sign"]);
      publicKey = await subtle.importKey(
        "jwk",
        { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true },
        ES256,
        true,
        ["verify"],
      );
      // a JWK's public point is taken as written, so prove it belongs to the private scalar before any signature
      const probe = await subtle.sign(ES256_SIGN, privateKey, PAIR_PROBE);
      paired = await subtle.verify(ES256_SIGN, publicKey, probe, PAIR_PROBE);
    } catch {
      // an import error may quote the key material, so it never travels on
      throw SecretSignerDriver.notAKey(secretName);
    }
    if (!paired) throw SecretSignerDriver.notAKey(secretName);
    return new MemorySignerDriver(keyId === "" ? secretName : keyId, { privateKey, publicKey });
  }
}
