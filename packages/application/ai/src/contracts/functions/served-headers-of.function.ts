/**
 * Stackra file contract:
 * Purpose: `servedHeadersOf(mediaType)`, the headers a stored attachment is served with: PNG, JPEG, GIF and WebP inline
 *          with their own type; every other accepted type as a download (`Content-Disposition: attachment`) with a safe
 *          type (text as `text/plain; charset=utf-8`); anything else, active types such as HTML and SVG included, as
 *          `application/octet-stream`; always `nosniff`.
 * Boundary: pure; the server decides the headers when it stores a file, from the checked media type, never from the
 *           client's file name, so a file whose bytes are HTML is never rendered as a page.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore`); STA-3331 (review M5).
 */
import { ATTACHMENT_MEDIA_TYPES } from "#contracts/constants/attachment-media-types.constant";

/** The types served inline. */
const INLINE: ReadonlySet<string> = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

/**
 * The served headers of one stored file.
 *
 * @param mediaType - the file's checked media type.
 * @returns its content type, disposition and the `nosniff` mark.
 * @example
 * servedHeadersOf("text/plain"); // { contentType: "text/plain; charset=utf-8", disposition: "attachment", noSniff: true }
 */
export function servedHeadersOf(mediaType: string): {
  readonly contentType: string;
  readonly disposition: "inline" | "attachment";
  readonly noSniff: true;
} {
  if (INLINE.has(mediaType))
    return { contentType: mediaType, disposition: "inline", noSniff: true };
  const known = Object.hasOwn(ATTACHMENT_MEDIA_TYPES, mediaType)
    ? ATTACHMENT_MEDIA_TYPES[mediaType]
    : undefined;
  if (known === undefined)
    return { contentType: "application/octet-stream", disposition: "attachment", noSniff: true };
  const contentType =
    known.kind === "text" || known.kind === "csv" ? `${mediaType}; charset=utf-8` : mediaType;
  return {
    contentType: mediaType === "text/markdown" ? "text/plain; charset=utf-8" : contentType,
    disposition: "attachment",
    noSniff: true,
  };
}
