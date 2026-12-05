/**
 * Stackra file contract:
 * Purpose: `MOTION_CUES`, the motion steps that are not a transition and so keep one value in both themes (ADR 0537
 *          decision 6 retimes only the transitions): the caret blink, the build-log floor, the pulse, the emphasis
 *          move, the confirmation hold, the hover card's open and close delays, and the count. Each theme spreads it
 *          in `motion` after its selection indicator, where they always stood.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0501 (section 9, as amended 2026-11-03); ADR 0537 (decision 6).
 */
import type { Theme } from "#contracts/types/theme.type";

/** The loops, holds, delays and counts, by name. */
export const MOTION_CUES: Theme["motion"] = {
  blink: { duration: "1000ms", easing: "steps(1)" },
  // One floor of a build-log reveal: a pipe segment or a terminal line appearing whole, never eased (the brand kit's
  // floor step, motion principles; ADR 0501 section 9 as amended 2026-11-03).
  floor: { duration: "80ms", easing: "steps(1)" },
  // A looping attention cue (a live dot, a beacon).
  pulse: { duration: "1200ms", easing: "ease-in-out" },
  // An attention move that settles (a bell wiggle, rings sweeping in).
  emphasis: { duration: "600ms", easing: "ease-in-out" },
  // How long a confirmation holds before it returns (a morph button's success state).
  hold: { duration: "1500ms", easing: "linear" },
  // The pause before a hover card opens, and before it closes once the pointer leaves.
  "hover-open": { duration: "500ms", easing: "linear" },
  "hover-close": { duration: "200ms", easing: "linear" },
  // A number counting to its value.
  count: { duration: "900ms", easing: "ease-out" },
};
