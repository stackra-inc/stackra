/**
 * Stackra file contract:
 * Purpose: `deviceProofPayload`, the text a device proof signs for one request: the prefix, the server's single-use
 *          challenge and the request's subject (the email address a code goes to), so a proof works once and only for
 *          that subject. The app (App Attest's client data, Play Integrity's request hash) and the server build it the
 *          same way from here.
 * Boundary: pure; the subject is trimmed and lower-cased. Never logged.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */

/**
 * The text bound into one request's device proof.
 *
 * @example
 * deviceProofPayload("stackra-device-proof", challenge, " Rana@Acme.Example "); // "stackra-device-proof:<c>:rana@acme.example"
 */
export function deviceProofPayload(prefix: string, challenge: string, subject: string): string {
  return `${prefix}:${challenge}:${subject.trim().toLowerCase()}`;
}
