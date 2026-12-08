/**
 * Stackra file contract:
 * Purpose: `DerNode`, one DER element read from a certificate or an Apple attestation extension: its tag, its content
 *          and its whole encoding.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** One DER element: `tag` is the identifier octet, `content` the value octets and `raw` the whole element. */
export interface DerNode {
  /** The identifier octet, for example 0x30 for a SEQUENCE or 0xa3 for the context tag [3]. */
  readonly tag: number;
  /** The value octets. */
  readonly content: Uint8Array;
  /** The whole element, tag and length included (what a signature covers). */
  readonly raw: Uint8Array;
}
