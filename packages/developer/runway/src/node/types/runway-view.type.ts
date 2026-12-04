/**
 * Stackra file contract:
 * Purpose: `RunwayView`, what `stackra runway show` prints: one runway file as Runway reads it, or with `--resolved`
 *          its effective configuration (plan item A42, recommendation 3), every value with its source, and with
 *          `--diff` the root file compared with Runway's defaults. It is the `--json` data of the command.
 * Boundary: type only; `runwayView` builds it. Names only: runway files hold no secret value.
 * Runtime: node
 * Governing contract: ADR 0296; ADR 0173 (names only); plan A42, A55 (option 4).
 */
import type { HostingPreset } from "#core/enums/hosting-preset.enum";
import type { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import type { DefaultsDiff } from "#core/types/defaults-diff.type";
import type { ResolvedEntry } from "#core/types/resolved-entry.type";

/** One runway file, as written or resolved. */
export type RunwayView = {
  /** The file shown, from the repository root (`runway.yaml`, `services/example/runway.yaml`). */
  readonly file: string;
  /** Whether Runway's layers are applied (`--resolved`). */
  readonly resolved: boolean;
  /** The hosting preset in force and its source; resolved views only. */
  readonly hosting?: { readonly preset: HostingPreset; readonly source: RunwayValueSource };
  /** The value shown: the file's keys first, in its order, then what a lower layer adds. */
  readonly value: unknown;
  /** Every leaf of `value` with its source. */
  readonly entries: readonly ResolvedEntry[];
  /**
   * With `--diff` (root only): the keys the file writes with Runway's default value, and the must-have and
   * recommended keys that still hold no value for an environment the app has.
   */
  readonly diff?: DefaultsDiff;
};
