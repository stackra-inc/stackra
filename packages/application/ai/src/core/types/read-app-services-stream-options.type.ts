/**
 * Stackra file contract:
 * Purpose: `ReadAppServicesStreamOptions`, the options of `readAppServicesStream`: the warnings sent first and
 *          whether raw events go out too.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
import type { AppServicesWarning } from "#core/types/app-services-warning.type";

/** The options of one read. */
export interface ReadAppServicesStreamOptions {
  /** The call's warnings, sent first in `stream-start`. */
  readonly warnings: readonly AppServicesWarning[];

  /** Whether each parsed event also goes out as a `raw` part. */
  readonly includeRaw: boolean;
}
