/**
 * Stackra file contract:
 * Purpose: `AttachmentCheck`, the verdict `checkAttachment` gives on one file: accepted with its configuration kind, or
 *          refused with the reason (`disabled`, `empty`, `kind_not_allowed`, `too_large`, `too_many`,
 *          `content_mismatch`; and from the image and conversion checks `image_too_large`, `image_unreadable`,
 *          `conversion_failed`).
 * Boundary: a type only; the client shows the reason in words, the server refuses the upload with it.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (the plan's step 3.6); STA-3331.
 */

/** The verdict on one attachment. */
export type AttachmentCheck =
  | { readonly ok: true; readonly kind: "image" | "pdf" | "text" | "csv" | "office" }
  | {
      readonly ok: false;
      readonly reason:
        | "disabled"
        | "empty"
        | "kind_not_allowed"
        | "too_large"
        | "too_many"
        | "content_mismatch"
        | "image_too_large"
        | "image_unreadable"
        | "conversion_failed";
    };
