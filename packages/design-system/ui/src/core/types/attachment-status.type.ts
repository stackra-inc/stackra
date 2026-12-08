/**
 * Stackra file contract:
 * Purpose: `AttachmentStatus`, the one state an AttachmentCard draws, read from its props by `attachmentStatusOf`: a
 *          failed upload (`error`), an upload under way, a virus check under way, a file the check blocked, or a file
 *          ready to open (`done`). It is the card's `data-status` on web.
 * Boundary: types only; internal to the AttachmentCard on both runtimes.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-1371; STA-3799.
 */

/** The state an AttachmentCard draws. */
export type AttachmentStatus = "error" | "uploading" | "scanning" | "blocked" | "done";
