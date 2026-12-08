/**
 * Stackra file contract:
 * Purpose: `RenderWfpMetadataOptions`, the options of `renderWfpMetadata`: the deploy's environment (the queue names
 *          carry it), the bundled main module's name, the script's tags and the live script (which orders the Durable
 *          Object migrations).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */
import type { WfpScript } from "#core/types/wfp-script.type";

/** Options of one metadata render. */
export interface RenderWfpMetadataOptions {
  /** The deploy's environment (`production`). */
  readonly environment: string;

  /** The bundled main module's name (`worker.js`). */
  readonly mainModule: string;

  /** The script's tags. */
  readonly tags: readonly string[];

  /** The live script; `null` or absent for a first upload. */
  readonly live?: WfpScript | null | undefined;
}
