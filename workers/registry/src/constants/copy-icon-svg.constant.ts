/**
 * Stackra file contract:
 * Purpose: `COPY_ICON_SVG`: the two glyphs of the card's icon-only Copy button (STA-3826): two stacked sheets (copy)
 *          and a check mark (copied), drawn after the Lucide `copy` and `check` icons the @stackra/ui buttons use.
 *          The page CSS shows one at a time from the button's `data-state` (BROWSE_SCRIPT sets `done` for 1.5 s).
 * Boundary: a constant only; inline SVG with no reference, no script and no colour (`currentColor`), so it follows the
 *           theme and the CSP. Decorative: the button carries the accessible name (`aria-label`).
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3826.
 */

/** The copy and check glyphs, 16 px, stroked in the button's text colour. */
export const COPY_ICON_SVG = `<svg class="icon-copy" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><svg class="icon-done" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>`;
