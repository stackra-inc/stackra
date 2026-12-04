/**
 * Stackra file contract:
 * Purpose: the hosting presets a root runway selects with one line, `hosting: <preset>` (plan item A42, layer 2): each
 *          names where the services of a deployed environment run when that environment names no `destinations` of its
 *          own. `compose` is the default and, for now, the only one (owner ruling 2 of 2026-12-04: self-hosting first,
 *          provisioned by Runway). The engine's managed cloud is no preset: with the runway file's engine block
 *          removed in 0.34.0 it is not offered to users, and the one internal product that still ships there names
 *          its `destinations` itself.
 * Boundary: an `Enum.of` value plus the type of the same name. Only destinations that exist are listed: `aws-ecs`,
 *           `helm` and the others join when their drivers land, so an editor never offers a host Runway cannot reach.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0352 (decision 1: one provider per destination); plan A42 (rulings 1 and 2).
 */
import { Enum } from "@stackra/contracts";

/** One case per hosting preset; each code is also the services destination it selects. */
export const HostingPreset = Enum.of({
  /** Self-hosted on one Docker host with Compose: the default when a root names no `hosting`. */
  Compose: "compose",
});

/** One of the codes above. */
export type HostingPreset = Enum.Value<typeof HostingPreset>;
