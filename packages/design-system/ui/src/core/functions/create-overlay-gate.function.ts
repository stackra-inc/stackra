/**
 * Stackra file contract:
 * Purpose: `createOverlayGate`, a transition gate: each overlay holds it while it enters or exits and releases it when
 *          its animation ends, and whatever opens next waits for `whenIdle()`. A hold that is never released ends by
 *          itself after `ceiling` milliseconds, so an overlay that unmounted mid-animation never wedges the page.
 * Boundary: a plain store with timers and no React, so core stays free of host libraries; `OVERLAY_GATE` is the one
 *           the page shares, and tests make their own.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (a transition gate stops an overlay from opening while another
 *          is still animating).
 */
import type { OverlayGate } from "#core/types/overlay-gate.type";

/** One hold: its ceiling timer and the callback its release runs. */
interface Hold {
  /** The timer that ends the hold at the ceiling. */
  readonly timer: ReturnType<typeof setTimeout>;
  /** What the release runs, once. */
  readonly onRelease: (() => void) | undefined;
}

/**
 * Creates a transition gate whose holds end by themselves after `ceiling` milliseconds.
 *
 * @param ceiling - the longest one hold lasts, in milliseconds.
 * @returns the gate.
 * @example
 * const gate = createOverlayGate(900);
 * gate.hold("invoice");
 * await gate.whenIdle(); // once "invoice" is released, or 900 ms later
 */
export function createOverlayGate(ceiling: number): OverlayGate {
  const holds = new Map<string, Hold>();
  let waiters: Array<() => void> = [];

  const settle = (): void => {
    if (holds.size > 0) return;
    const ready = waiters;
    waiters = [];
    for (const resolve of ready) resolve();
  };

  const end = (id: string, isReleased: boolean): void => {
    const hold = holds.get(id);
    if (hold === undefined) return;
    clearTimeout(hold.timer);
    holds.delete(id);
    if (isReleased) hold.onRelease?.();
    settle();
  };

  return {
    hold: (id, onRelease) => {
      const earlier = holds.get(id);
      if (earlier !== undefined) clearTimeout(earlier.timer);
      holds.set(id, { timer: setTimeout(() => end(id, true), ceiling), onRelease });
    },
    release: (id) => end(id, true),
    drop: (id) => end(id, false),
    isIdle: () => holds.size === 0,
    whenIdle: () =>
      holds.size === 0
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            waiters.push(resolve);
          }),
  };
}
