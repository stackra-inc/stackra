/**
 * Stackra file contract:
 * Purpose: `ATTACHMENT_MEDIA_TYPES`, the media types the assistant takes as attachments and the configuration kind
 *          each belongs to (`image`, `pdf`, `text`, `csv` or `office`), with the content each must sniff as.
 * Boundary: a constant; a media type not listed is refused whatever the product allows. Office files are the Open XML
 *           formats, whose bytes are a zip container; the legacy binary formats are not taken.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6: type and size checks); ADR 0305 (rules 10 and 12); STA-3331.
 */

/** Each accepted media type: its configuration kind and the media type its bytes must sniff as. */
export const ATTACHMENT_MEDIA_TYPES: Readonly<
  Record<
    string,
    { readonly kind: "image" | "pdf" | "text" | "csv" | "office"; readonly sniff: string }
  >
> = Object.freeze({
  "image/png": { kind: "image", sniff: "image/png" },
  "image/jpeg": { kind: "image", sniff: "image/jpeg" },
  "image/gif": { kind: "image", sniff: "image/gif" },
  "image/webp": { kind: "image", sniff: "image/webp" },
  "application/pdf": { kind: "pdf", sniff: "application/pdf" },
  "text/plain": { kind: "text", sniff: "text/plain" },
  "text/markdown": { kind: "text", sniff: "text/plain" },
  "text/csv": { kind: "csv", sniff: "text/plain" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    kind: "office",
    sniff: "application/zip",
  },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    kind: "office",
    sniff: "application/zip",
  },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    kind: "office",
    sniff: "application/zip",
  },
});
