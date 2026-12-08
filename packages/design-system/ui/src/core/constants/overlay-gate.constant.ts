/**
 * Stackra file contract:
 * Purpose: `OVERLAY_GATE`, the one transition gate of the page: every drawer addressed by the URL holds it while it
 *          enters or exits, and a stacked layer, the next route's drawer or a question opens only once it is idle.
 *          App code that opens its own dialog right after a drawer closes awaits `OVERLAY_GATE.whenIdle()` first.
 * Boundary: module state, one per JavaScript realm; a hold ends by itself after 900 ms (the sheet moves for about
 *           half a second), so an overlay that went away mid-animation never blocks the next.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the transition gate).
 */
import { createOverlayGate } from "#core/functions/create-overlay-gate.function";

/** The page's transition gate. */
export const OVERLAY_GATE = createOverlayGate(900);
