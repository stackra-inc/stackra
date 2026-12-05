/**
 * Stackra file contract:
 * Purpose: `prepareAttachment(file, rules, current, resizer)`, the client half of the attachments pipeline: read the
 *          first bytes, refuse with the same checks the server runs before anything uploads, and scale an image's long
 *          edge down to the configured 1,568 or 2,576 pixels through the host's `ImageResizer`.
 * Boundary: no DOM and no upload: it returns the file to upload (resized or as it was) and its kind, or the refusal
 *           for the composer to show. Without a resizer an image goes as it is; the server's checks still apply. Only
 *           images are resized, and never up.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: type and size checks, client resize); STA-3331.
 */
import type { AttachmentFile } from "#client/types/attachment-file.type";
import type { ImageResizer } from "#client/types/image-resizer.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { checkAttachment } from "#contracts/functions/check-attachment.function";
import { fitWithin } from "#contracts/functions/fit-within.function";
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
  const bytes = await file.bytes();
  const check = checkAttachment(
    { name: file.name, mediaType: file.type, bytes: file.size, head: bytes.subarray(0, HEAD) },
    rules,
    current,
  );
  if (!check.ok) return check;
  if (check.kind !== "image" || resizer === undefined) return { ok: true, file, kind: check.kind };
  const { width, height } = await resizer.measure(file);
  const target = fitWithin(width, height, rules.resizeLongEdge);
  if (!target.scaled) return { ok: true, file, kind: check.kind };
  const resized = await resizer.resize(file, { width: target.width, height: target.height });
  return { ok: true, file: resized, kind: check.kind };
}
