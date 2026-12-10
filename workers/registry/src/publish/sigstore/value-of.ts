/**
 * Stackra file contract:
 * Purpose: `valueOf`: the value bytes of a DER element, as a view (STA-3976 F2).
 * Boundary: pure; no copy.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */
import type { DerNode } from "#src/interfaces/der-node.interface";

/** The value bytes of an element (a view, not a copy). */
export const valueOf = (bytes: Uint8Array, node: DerNode): Uint8Array =>
  bytes.subarray(node.valueStart, node.end);
