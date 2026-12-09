/**
 * Stackra file contract:
 * Purpose: `SignerOptions`, the shape of `SignerConfig`: the key id each signature names, the KMS key the `kms`
 *          driver of the `Signer` port signs with, the secret the `secret` driver reads its P-256 key from, and how long
 *          one KMS request may take (`timeoutMs`).
 * Boundary: a shape class; it registers this package's own schema (`SIGNER_CONFIG_SCHEMA`) for itself when the module
 *           loads. Ids and names only: the private key stays in KMS, in a secret the runtime's `SecretStore` holds
 *           (`secret`), or in process for the `ephemeral` driver, and is never configured.
 * Runtime: isomorphic
 * Governing contract: ADR 0416; ADR 0146 as amended; ADR 0294 (decisions 19 and 26); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923: an outbound timeout is configuration).
 */
import "#core/types/signer-driver-names.type";

import type { DriverName } from "@stackra/container";
import type { Signer } from "@stackra/contracts";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { SIGNER_CONFIG_SCHEMA } from "#core/constants/signer-config-schema.constant";

/**
 * The signer's settings.
 *
 * @example
 * export class SignerConfig extends BaseSignerConfig {
 *   override driver = "kms" as const;
 *   override keyId = "usage-2026";
 *   override kmsKeyId = "alias/usage-signing";
 * }
 */
export class SignerOptions extends Schema {
  /**
   * Milliseconds one KMS request may take before it fails (100 to 60,000); the SDK's own default is no limit, and every
   * seal and unseal of a tenant key waits on this call. 10 seconds by default.
   */
  @Int({
    min: 100,
    max: 60_000,
  })
  timeoutMs = 10_000;

  /**
   * Which `Signer` driver runs: `ephemeral` (a key pair in process, dev and tests), `kms` (production on AWS) or
   * `secret` (production with no KMS, such as Workers: a P-256 key held as a secret).
   */
  driver: DriverName<Signer> = "ephemeral";

  /** The id each signature names, so a verifier picks the key; empty means the KMS key id, the secret's name, or `ephemeral`. */
  keyId = "";

  /** The KMS key id, ARN or alias the `kms` driver signs with; it refuses to sign while this is empty. */
  kmsKeyId = "";

  /**
   * The secret (SCREAMING_SNAKE, such as `USAGE_SIGNING_KEY`) holding the P-256 private key the `secret` driver signs
   * with, as PKCS#8 (PEM or base64 DER) or a JWK; it refuses to sign while this is empty. The name only, never the key.
   */
  secretName = "";

  /** The KMS region the `aws-sdk` client calls (`me-central-1`); empty means the SDK's default (`AWS_REGION`). */
  region = "";
}

registerSchemas([[SignerOptions, SIGNER_CONFIG_SCHEMA]]);
