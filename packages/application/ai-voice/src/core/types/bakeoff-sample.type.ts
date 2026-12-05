/**
 * Stackra file contract:
 * Purpose: `BakeoffSample`, one clip of the speech bake-off: its id, dialect, the words it says (the reference), the
 *          audio file's name, and where the clip comes from.
 * Boundary: a type only. The audio is a file name looked up outside every repository (the harness's `loadAudio`);
 *           no clip is committed. Provenance is required: a synthetic clip says how it was made, a licensed one names
 *           its licence and citation, and a person's voice names the consent record (ADR 0538 decision 27).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 5 and 27); ADR 0305 (rules 10 and 12); STA-3330.
 */
import type { BakeoffDialect } from "#core/types/bakeoff-dialect.type";

/** One bake-off clip. */
export interface BakeoffSample {
  /** Unique within the set, such as `egy-1`. */
  readonly id: string;
  /** The Arabic variety it is spoken in. */
  readonly dialect: BakeoffDialect;
  /** The words the clip says, as a person would write them. */
  readonly reference: string;
  /** The audio file's name, looked up outside the repository; never a path into it. */
  readonly audio: string;
  /** Where the clip comes from. */
  readonly source:
    | { readonly kind: "synthetic"; readonly note: string }
    | { readonly kind: "licensed"; readonly licence?: string; readonly citation?: string }
    | { readonly kind: "consented"; readonly consentRecord?: string };
}
