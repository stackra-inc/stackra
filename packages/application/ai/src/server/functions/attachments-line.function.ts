/**
 * Stackra file contract:
 * Purpose: `attachmentsLine(refs)`, the line the server puts before a prompt that names attachments: each file's name,
 *          media type, size and its `store:<key>` link, so the model can name the file and the host's tools and
 *          `openFile` can open it for the signed-in person.
 * Boundary: pure. Only references the server checked belong to the sender (`FileStore.url` for the person and scope)
 *           reach it; the link is the store key, never a public URL. Each name is written as a JSON string, so a name
 *           cannot end the line or start another; the empty list writes nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28; the amendments of 2026-12-05: `store:<key>` links and the joined
 *                     branches).
 */
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";
import { ATTACHMENTS_MARKER } from "#server/constants/attachments-marker.constant";

/**
 * The attachments line of `refs`.
 *
 * @param refs - the checked references of one `send`.
 * @returns the line with its blank-line end, or `""` when there are none.
 * @example
 * attachmentsLine([{ id: "att/1", name: "a.png", mediaType: "image/png", bytes: 10 }]);
 * // '[attachments "a.png" image/png 10 bytes store:att/1]\n\n'
 */
export function attachmentsLine(refs: readonly AttachmentRef[]): string {
  if (refs.length === 0) return "";
  const files = refs.map(
    (ref) => `${JSON.stringify(ref.name)} ${ref.mediaType} ${ref.bytes} bytes store:${ref.id}`,
  );
  return `${ATTACHMENTS_MARKER}${files.join("; ")}]\n\n`;
}
