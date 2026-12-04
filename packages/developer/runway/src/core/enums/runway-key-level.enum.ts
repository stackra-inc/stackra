/**
 * Stackra file contract:
 * Purpose: how much a root runway key matters before an app ships (the owner's direction of 2026-12-04: the created
 *          root writes out every environment and the main settings, "the must have and recommended to have
 *          attributes"): a must-have key has to hold a value (the file's or Runway's default) for the app to deploy;
 *          a recommended key has a sensible default the developer should look at. The published schema starts each
 *          key's description with "Must have:" or "Recommended:", and `stackra runway show --resolved --diff` lists
 *          the must-haves still missing.
 * Boundary: an `Enum.of` value plus the type of the same name; the codes are the `--json` form's.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (as directed by the owner on 2026-12-04).
 */
import { Enum } from "@stackra/contracts";

/** One case per level, strongest first. */
export const RunwayKeyLevel = Enum.of({
  /** The app cannot deploy without a value; Runway may still default it. */
  Must: "must",
  /** A default is given; read it before shipping. */
  Recommended: "recommended",
});

/** One of the codes above. */
export type RunwayKeyLevel = Enum.Value<typeof RunwayKeyLevel>;
