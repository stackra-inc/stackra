/**
 * Stackra file contract:
 * Purpose: the `ephemeral` driver of @stackra/contracts' `Signer` port: ES256 signatures with an ECDSA P-256 key pair
 *          generated in process on first use, for tests and local development of a service that injects `Signer`.
 * Boundary: the container's twin of @stackra/contracts' `MemorySignerDriver`, which this driver delegates to. The
 *           private key is non-extractable and lives only as long as the process, so a signature made before a
 *           restart no longer matches `publicKey()` after it: never bind this driver where a signature must outlive
 *           the process. Production binds `kms`. The key id is `SignerConfig.keyId`, or `ephemeral` when empty.
 * Runtime: isomorphic
 * Governing contract: ADR 0416; ADR 0266 (memory first); ADR 0263 (a driver is named by its file: `ephemeral`); the lazy
 *                     delegate is `lazySigner`, shared with the `secret` driver (STA-3542).
 */
import { Driver } from "@stackra/container";
import { MemorySignerDriver, Signer } from "@stackra/contracts";
import type { Signature, SignerPublicKey } from "@stackra/contracts";

import type { SignerConfig } from "#config/signer.config";
import { lazySigner } from "#core/functions/lazy-signer.function";

/** The key id when the config names none. */
const DEFAULT_KEY_ID = "ephemeral";

/**
 * Signs with a key pair made for this process.
 *
 * @example
 * const signer = new EphemeralSignerDriver(buildConfig(SignerConfig, { values: {} }));
 * const signature = await signer.sign(bytes);
 */
export class EphemeralSignerDriver extends Driver(Signer, { testDefault: true }) {
  /** The id signatures name; read on first use, never at construction. */
  private readonly config: SignerConfig;

  /** The contracts driver over this process's key pair, generated on first use under the config's key id. */
  private readonly delegate = lazySigner(() =>
    MemorySignerDriver.generate(this.config.keyId === "" ? DEFAULT_KEY_ID : this.config.keyId),
  );

  /**
   * @param config - the id signatures name.
   */
  constructor(config: SignerConfig) {
    super();
    this.config = config;
  }

  /** A detached ES256 signature of `message`. */
  async sign(message: Uint8Array): Promise<Signature> {
    return this.delegate.sign(message);
  }

  /** The public key of this process's key pair. */
  async publicKey(): Promise<SignerPublicKey> {
    return this.delegate.publicKey();
  }
}
