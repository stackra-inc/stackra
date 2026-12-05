/**
 * Stackra file contract:
 * Purpose: `checkImagePixels(bytes)`, whether an image is small enough to decode: its header must be readable and its
 *          width times height at most `ATTACHMENT_LIMITS.maxImagePixels`.
 * Boundary: pure; both halves run it before anything decodes the image (the client's resizer, the server's store or
 *           model), so a small file that inflates to billions of pixels is refused. An image whose size cannot be
 *           read is refused too.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6); STA-3331 (review M6).
 */
import { ATTACHMENT_LIMITS } from "#contracts/constants/attachment-limits.constant";
import { imageSizeOf } from "#contracts/functions/image-size-of.function";

/**
 * The pixel verdict on one image.
 *
 * @param bytes - the image's bytes.
 * @returns `{ ok: true }`, or the refusal.
 * @example
 * checkImagePixels(bomb); // { ok: false, reason: "image_too_large" }
 */
export function checkImagePixels(
  bytes: Uint8Array,
):
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "image_too_large" | "image_unreadable" } {
  const size = imageSizeOf(bytes);
  if (size === undefined || size.width <= 0 || size.height <= 0)
    return { ok: false, reason: "image_unreadable" };
  return size.width * size.height > ATTACHMENT_LIMITS.maxImagePixels
    ? { ok: false, reason: "image_too_large" }
    : { ok: true };
}
