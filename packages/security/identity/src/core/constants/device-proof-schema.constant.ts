/**
 * Stackra file contract:
 * Purpose: `DEVICE_PROOF_SCHEMA`, the zod schema of a device proof header's JSON (`DeviceProof`): an iOS App Attest
 *          assertion with its key id, or an Android Play Integrity token, each with the server challenge it was made
 *          for.
 * Boundary: a module-level constant; sizes and alphabets are bounded so a hostile header costs nothing to refuse.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { z } from "zod";

/** A server challenge: 43 base64url characters (32 random octets). */
const CHALLENGE = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** The shape of a device proof header. */
export const DEVICE_PROOF_SCHEMA = z.discriminatedUnion("platform", [
  z.object({
    platform: z.literal("ios"),
    challenge: CHALLENGE,
    keyId: z.string().regex(/^[A-Za-z0-9+/]{43}=$/),
    assertion: z
      .string()
      .min(1)
      .max(4096)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }),
  z.object({
    platform: z.literal("android"),
    challenge: CHALLENGE,
    token: z
      .string()
      .min(1)
      .max(8192)
      .regex(/^[A-Za-z0-9._-]+$/),
  }),
]);
