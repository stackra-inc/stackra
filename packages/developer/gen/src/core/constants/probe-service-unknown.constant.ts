/**
 * Stackra file contract:
 * Purpose: `PROBE_SERVICE_UNKNOWN`, the refusal of a root runway whose `probes.service` names no service of the app:
 *          its stable code and the runway key it quotes. `probeOwnerOf` builds the message and the fix from them, with
 *          the services the app does declare, so the person can pick one without reading gen's source.
 * Boundary: a constant. The text quotes the user's own runway key, since the person must find it, and never names the
 *           service runtime's vendor (plan item A48), like every gen refusal.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: one service owns the probe routes); ADR 0296 (the root
 *                     runway); ADR 0231 (snake_case machine codes); STA-3274.
 */

/** The unknown probe owner's refusal: one code and the key it is about. */
export const PROBE_SERVICE_UNKNOWN = {
  /** The stable refusal code (snake case, like every gen refusal). */
  code: "probe_service_unknown",
  /** The root runway key that names the probe owner, as the person finds it in their runway.yaml. */
  key: "probes.service",
} as const;
