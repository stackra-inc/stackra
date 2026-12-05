/**
 * Stackra file contract:
 * Purpose: `prepareAttachment(file, rules, current, resizer)`, the client half of the attachments pipeline: read the
 *          first bytes, refuse with the same checks the server runs before anything uploads, and scale an image's long
 *          edge down to the configured 1,568 or 2,576 pixels through the host's `ImageResizer`.
 * Boundary: no DOM and no upload: it returns the file to upload (resized or as it was) and its kind, or the refusal
 *           for the composer to show. A file over the size cap is refused before it is read; an image above the pixel
 *           cap, or with an unreadable header, before the resizer decodes it. Without a resizer an image goes as it
 *           is; the server's checks still apply. Only images are resized, and never up.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: type and size checks, client resize); STA-3331.
 */
import type { AttachmentFile } from "#client/types/attachment-file.type";
import type { ImageResizer } from "#client/types/image-resizer.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { checkAttachment } from "#contracts/functions/check-attachment.function";
import { checkImagePixels } from "#contracts/functions/check-image-pixels.function";
import { fitWithin } from "#contracts/functions/fit-within.function";
import { isTextFile } from "#contracts/functions/is-text-file.function";
import type { AttachmentCheck } from "#contracts/types/attachment-check.type";

/** The bytes the content check reads. */
const HEAD = 512;

/**
 * Checks one picked file and resizes it when it is a large image.
 *
 * @param file - the picked file.
 * @param rules - the product's attachment rules.
 * @param current - how many files and images are already attached.
 * @param resizer - the host's image resizer, when it has one.
 * @returns the file to upload and its kind, or the refusal.
 * @example
 * const prepared = await prepareAttachment(file, config.attachments, { files: 1 }, canvasResizer);
 */
export async function prepareAttachment(
  file: AttachmentFile,
  rules: AssistantPublicConfig["attachments"],
  current: { readonly files?: number; readonly images?: number },
  resizer?: ImageResizer,
): Promise<
  | {
      readonly ok: true;
      readonly file: AttachmentFile;
      readonly kind: Extract<AttachmentCheck, { readonly ok: true }>["kind"];
    }
  | Extract<AttachmentCheck, { readonly ok: false }>
> {
  // The size is known before reading: a file over the cap is never read into memory.
  if (rules.enabled && file.size > rules.maxBytesPerFile) return { ok: false, reason: "too_large" };
  const bytes = await file.bytes();
  const check = checkAttachment(
    { name: file.name, mediaType: file.type, bytes: file.size, head: bytes.subarray(0, HEAD) },
    rules,
    current,
  );
  if (!check.ok) return check;
  // Text and CSV are checked to their last byte, not only the sniffed head.
  if ((check.kind === "text" || check.kind === "csv") && !isTextFile(bytes))
    return { ok: false, reason: "content_mismatch" };
  if (check.kind !== "image") return { ok: true, file, kind: check.kind };
  // The pixel count comes from the header, before anything decodes the image (a decompression bomb).
  const pixels = checkImagePixels(bytes);
  if (!pixels.ok) return pixels;
  if (resizer === undefined) return { ok: true, file, kind: check.kind };
  const { width, height } = await resizer.measure(file);
  const target = fitWithin(width, height, rules.resizeLongEdge);
  if (!target.scaled) return { ok: true, file, kind: check.kind };
  const resized = await resizer.resize(file, { width: target.width, height: target.height });
  return { ok: true, file: resized, kind: check.kind };
}
