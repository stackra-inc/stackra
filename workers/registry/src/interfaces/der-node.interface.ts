/**
 * Stackra file contract:
 * Purpose: `DerNode`: one DER element as the provenance check's DER reader sees it: its tag byte and where its
 *          header, value and end sit in the input (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */

/** One DER element: its tag byte and where its header, value and end sit in the input. */
export interface DerNode {
  /** The tag byte (class, constructed bit and number), e.g. 0x30 for SEQUENCE. */
  readonly tag: number;
  /** The offset of the tag byte. */
  readonly start: number;
  /** The offset of the first value byte. */
  readonly valueStart: number;
  /** The offset just past the last value byte. */
  readonly end: number;
}
