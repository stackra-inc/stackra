/**
 * Stackra file contract:
 * Purpose: `OverlayGate`, the transition gate every drawer addressed by the URL reports its enter and exit
 *          animations to, so the next overlay (a stacked layer, the next route's drawer, a question) opens only once
 *          nothing is moving: React Aria does not open a dialog while another is still animating out.
 * Boundary: types only; `createOverlayGate` makes one and `OVERLAY_GATE` is the one the page shares.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (one declaration per file); STA-3051 (the transition gate).
 */

/** A gate that holds while any overlay animates. */
export interface OverlayGate {
  /**
   * Marks the overlay `id` as animating. `onRelease` runs once, when `release(id)` is called or the gate's ceiling
   * passes, whichever is first; holding the same id again replaces the earlier hold and its callback.
   */
  readonly hold: (id: string, onRelease?: () => void) => void;
  /** Ends the hold of `id` and runs its callback: the animation finished. */
  readonly release: (id: string) => void;
  /** Ends the hold of `id` without running its callback: the overlay went away mid-animation. */
  readonly drop: (id: string) => void;
  /** Whether no overlay is animating right now. */
  readonly isIdle: () => boolean;
  /** Resolves once no overlay is animating; at once when none is. */
  readonly whenIdle: () => Promise<void>;
}
