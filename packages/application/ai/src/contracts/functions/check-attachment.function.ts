/**
 * Stackra file contract:
 * Purpose: `checkAttachment(file, rules, current)`, whether a file may be attached: attachments on, not empty, a media
 *          type the assistant takes and the product allows, within the size cap, within the file and image counts,
 *          and bytes that are what the type claims; accepted with its kind, or refused with the reason.
 * Boundary: pure; the client runs it before an upload and the server runs it again on the bytes it received, so a
 *           client is never trusted. The declared type must match the sniffed content: a renamed executable, a PNG
 *           sent as JPEG and a binary sent as text are refused.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28 and the plan's step 3.6: type, size and content checks); STA-3331.
 */
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import { ATTACHMENT_MEDIA_TYPES } from "#contracts/constants/attachment-media-types.constant";
import { sniffMediaType } from "#contracts/functions/sniff-media-type.function";
import type { AttachmentCheck } from "#contracts/types/attachment-check.type";

/**
 * The verdict on one file.
 *
 * @param file - the file's name, declared media type, size in bytes and first bytes (512 are enough).
 * @param rules - the product's attachment rules.
 * @param current - how many files and images are already attached.
 * @returns `{ ok: true, kind }`, or `{ ok: false, reason }`.
 * @example
 * checkAttachment({ name: "a.pdf", mediaType: "application/pdf", bytes: 10, head }, rules); // { ok: true, kind: "pdf" }
 */
export function checkAttachment(
  file: {
    readonly name: string;
    readonly mediaType: string;
    readonly bytes: number;
    readonly head: Uint8Array;
  },
  rules: AssistantPublicConfig["attachments"],
  current: { readonly files?: number; readonly images?: number } = {},
): AttachmentCheck {
  if (!rules.enabled) return { ok: false, reason: "disabled" };
  if (file.bytes <= 0) return { ok: false, reason: "empty" };
  const known = Object.hasOwn(ATTACHMENT_MEDIA_TYPES, file.mediaType)
    ? ATTACHMENT_MEDIA_TYPES[file.mediaType]
    : undefined;
  if (known === undefined || !rules.kinds.includes(known.kind))
    return { ok: false, reason: "kind_not_allowed" };
  if (file.bytes > rules.maxBytesPerFile) return { ok: false, reason: "too_large" };
  if ((current.files ?? 0) >= rules.maxFiles) return { ok: false, reason: "too_many" };
  if (known.kind === "image" && (current.images ?? 0) >= rules.maxImages)
    return { ok: false, reason: "too_many" };
  if (sniffMediaType(file.head) !== known.sniff) return { ok: false, reason: "content_mismatch" };
  return { ok: true, kind: known.kind };
}
