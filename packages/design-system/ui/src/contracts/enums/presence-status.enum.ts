/**
 * Stackra file contract:
 * Purpose: the presence states a collaborator can be in: `active` (working on the surface now), `idle` (here, but has
 *          not moved for a while) and `away` (the tab is hidden or the device is asleep).
 * Boundary: the values only; the PresenceBar draws each as a status dot with a word, never as colour alone. Who is in
 *           which state is decided by the caller's presence feed (`@stackra/collaboration`), not by the component.
 * Runtime: isomorphic
 * Governing contract: ADR 0346 (decision 4: `presence`, who is here, with a state); ADR 0302 (decision 3); STA-3422.
 */

/** The presence states. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels.
export const PresenceStatus = Object.freeze(["active", "idle", "away"] as const);

/** One presence state. */
export type PresenceStatus = (typeof PresenceStatus)[number];
