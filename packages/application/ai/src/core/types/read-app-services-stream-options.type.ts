/**
 * Stackra file contract:
 * Purpose: `ReadAppServicesStreamOptions`, the options of `readAppServicesStream`: the warnings sent first,
 *          whether raw events go out too, and the caller's abort signal.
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

  /**
   * The caller's abort signal (the AI SDK call's `abortSignal`), when it gave one. A read that fails after the caller
   * aborted errors the stream with the abort itself, so the caller sees its own cancel and not a failed answer.
   */
  readonly abortSignal?: AbortSignal | undefined;
}
