/**
 * Stackra file contract:
 * Purpose: `SIGNER_CONFIG_SCHEMA`, the zod schema this package ships for `SignerConfig` (exported as `SignerConfig$`):
 *          the key id signatures name, the KMS key the `kms` driver signs with and the region its
 *          `aws-sdk` client calls, how long one KMS request may take (`timeoutMs`, 100 ms to 60 s, 10 s by default),
 *          and the secret the `secret` driver reads its key from.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `SignerOptions`' initializers (tested). Ids only, never a key.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0416; ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { z } from "zod";

import { SIGNER_DRIVERS } from "#core/constants/signer-drivers.constant";

/** The shipped `SignerConfig$`. */
export const SIGNER_CONFIG_SCHEMA = z.object({
  driver: z.enum(SIGNER_DRIVERS).default("ephemeral"),
  keyId: z.string().default(""),
  kmsKeyId: z.string().default(""),
  secretName: z.string().default(""),
  region: z.string().default(""),
  timeoutMs: z.number().int().min(100).max(60_000).default(10_000),
});
