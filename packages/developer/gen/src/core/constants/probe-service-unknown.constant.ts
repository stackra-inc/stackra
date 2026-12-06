/**
 * Stackra file contract:
 * Purpose: `PROBE_SERVICE_UNKNOWN`, the refusals of a root runway whose `probes.service` names no single member of a
 *          host app: its stable codes (`probe_service_unknown` for a key no host-app member has, a standalone
 *          service's included, since a standalone service always serves its own probes; `probe_service_ambiguous` for
 *          a key members of two host apps share) and the runway key they quote. `probeOwnerOf` builds the message and
 *          the fix from them, with the host-app members the repository does have.
 * Boundary: a constant. The text quotes the user's own runway key, since the person must find it, and never names the
 *           service runtime's vendor (plan item A48), like every gen refusal.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: one owner per host app); ADR 0296 (the root runway); ADR
 *                     0231 (snake_case machine codes); STA-3274.
 */

/** The probe owner's refusals: the codes and the key they are about. */
export const PROBE_SERVICE_UNKNOWN = {
  /** A key that is no member of any host app (snake case, like every gen refusal). */
  code: "probe_service_unknown",
  /** A key members of two or more host apps share. */
  ambiguous: "probe_service_ambiguous",
  /** The root runway key that names the probe owner, as the person finds it in their runway.yaml. */
  key: "probes.service",
} as const;
