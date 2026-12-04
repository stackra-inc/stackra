/**
 * Stackra file contract:
 * Purpose: where one resolved runway value came from (plan item A42, the four layers): the defaults built into Runway,
 *          the hosting preset the root selects, the root runway file, or a member runway file. `stackra runway show
 *          --resolved` marks every value with one of these, so a reader sees which line to edit.
 * Boundary: an `Enum.of` value plus the type of the same name; the codes are what the `--json` form prints.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0231 (stable codes); plan A42 (layers 1 to 4), A55 (the member half).
 */
import { Enum } from "@stackra/contracts";

/** One case per layer, lowest first. */
export const RunwayValueSource = Enum.of({
  /** A default built into Runway (`RUNWAY_DEFAULTS`, or a schema default such as `providers.aws.account`). */
  BuiltIn: "built-in",
  /** The services destination the root's hosting preset gives a deployed environment (`HOSTING_PRESETS`). */
  Preset: "preset",
  /** The root `runway.yaml`. */
  Root: "root",
  /** A member's own `runway.yaml`. */
  Member: "member",
});

/** One of the codes above. */
export type RunwayValueSource = Enum.Value<typeof RunwayValueSource>;
