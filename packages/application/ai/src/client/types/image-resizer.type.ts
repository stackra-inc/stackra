/**
 * Stackra file contract:
 * Purpose: `ImageResizer`, what the host gives the client's attachment pipeline to resize images: measure an image and
 *          draw it at a smaller size.
 * Boundary: a structural type only; the host implements it with a canvas on web or the platform's image library on a
 *           phone, so `./client` stays free of DOM and native code. The pipeline asks only for a smaller size.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); ADR 0538 (the plan's step 3.6: client resize); STA-3331.
 */
import type { AttachmentFile } from "#client/types/attachment-file.type";

/** The host's image resizer. */
export interface ImageResizer {
  /** The image's size in pixels. */
  readonly measure: (
    file: AttachmentFile,
  ) => Promise<{ readonly width: number; readonly height: number }>;
  /** The image drawn at this size, as a new file. */
  readonly resize: (
    file: AttachmentFile,
    size: { readonly width: number; readonly height: number },
  ) => Promise<AttachmentFile>;
}
