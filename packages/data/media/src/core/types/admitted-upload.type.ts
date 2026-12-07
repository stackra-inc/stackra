/**
 * Stackra file contract:
 * Purpose: `AdmittedUpload`, what `MediaLibrary.admitResumableUpload` answers when a tus server may start an upload:
 *          the key to store the bytes under, the upload id the client claims it by, and the media type to store it as.
 * Boundary: a type only; every value comes from the server's own record, never from the tus creation request. The key
 *           is fresh per admission (`<upload id>.<32 random hex digits>`), so two tus uploads never write one file.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2: tus uploads).
 */
import type { PublicId } from "@stackra/contracts";

import type { MediaType } from "#core/enums/media-type.enum";

/** A tus upload the server admitted. */
export interface AdmittedUpload {
  /**
   * The key the tus server stores the bytes under (`uploads/<key>` and `uploads/<key>.info`, tusd's upload id): the
   * only file a claim of `upload` reads, so a second tus upload started for the same id can never replace it.
   */
  readonly key: string;

  /** The upload id the client claims the file by; the tus server keeps it as `upload` metadata for its hooks. */
  readonly upload: PublicId<"upl">;

  /** The media type admitted at creation: the tus server stores the bytes with it (`filetype`). */
  readonly mediaType: MediaType;
}
