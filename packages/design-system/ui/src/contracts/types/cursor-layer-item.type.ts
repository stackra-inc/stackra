/**
 * Stackra file contract:
 * Purpose: `CursorLayerItem`, one live cursor on a CursorLayer: a stable id and the LiveCursor's own props.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0346 (decision 4); STA-3422.
 */
import type { LiveCursorContractProps } from "#contracts/types/live-cursor-contract-props.type";

/** One cursor on a CursorLayer. */
export interface CursorLayerItem extends LiveCursorContractProps {
  /** A stable id (the peer id: a person with two tabs has two cursors), used as the React key. */
  readonly id: string;
}
