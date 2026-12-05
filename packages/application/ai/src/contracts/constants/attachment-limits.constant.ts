/**
 * Stackra file contract:
 * Purpose: `ATTACHMENT_LIMITS`, the attachment pipeline's safety limits: the most pixels an image may have (40 million,
 *          against decompression bombs), and for office conversion the most bytes a file may expand to, the most zip
 *          entries, the time limit and the longest text handed to the model.
 * Boundary: data the product edits; `checkImagePixels`, `acceptAttachment` and every `OfficeConverter` read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6); the owner's rule "configuration, not code"; STA-3331.
 */

/** The attachment pipeline's limits. */
export const ATTACHMENT_LIMITS = Object.freeze({
  maxImagePixels: 40_000_000,
  office: Object.freeze({
    maxExpandedBytes: 50_000_000,
    maxEntries: 2000,
    timeoutMs: 15_000,
    maxTextLength: 200_000,
  }),
});
