/**
 * Stackra file contract:
 * Purpose: the certificate algorithms the App Attest check accepts: the two named curves of Apple's attestation
 *          chain (P-256 for the device's key, P-384 for Apple's CAs) and the two ECDSA signature hashes.
 * Boundary: identifiers and Web Crypto names only; anything else fails the check.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** Named curves by identifier (Web Crypto name, coordinate size in octets), and ECDSA signatures by identifier. */
export const CERTIFICATE_ALGORITHMS = {
  curves: new Map<string, { readonly name: "P-256" | "P-384"; readonly size: number }>([
    ["1.2.840.10045.3.1.7", { name: "P-256", size: 32 }],
    ["1.3.132.0.34", { name: "P-384", size: 48 }],
  ]),
  signatures: new Map<string, "SHA-256" | "SHA-384">([
    ["1.2.840.10045.4.3.2", "SHA-256"],
    ["1.2.840.10045.4.3.3", "SHA-384"],
  ]),
  /** Basic constraints (RFC 5280 section 4.2.1.9): only a CA may sign another certificate. */
  basicConstraints: "2.5.29.19",
} as const;
