/**
 * Stackra file contract:
 * Purpose: `VOICE_CLIP_LIMITS`, the longest clip a cloud speech driver holds on the server: two minutes of audio, in
 *          the stream's own format.
 * Boundary: data the product edits; a driver that takes a whole clip refuses past it (`clip_too_long`) instead of
 *           buffering without bound, so memory and the time audio is held stay capped.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26: no audio kept); the owner's rule "configuration, not code"; STA-3329.
 */

/** The cloud drivers' clip limit. */
export const VOICE_CLIP_LIMITS = Object.freeze({ maxSeconds: 120 });
