/**
 * Stackra file contract:
 * Purpose: `AttachmentScan`, where an uploaded file's virus check stands: `scanning` while it runs, `blocked` when the
 *          file failed it. A clean or unchecked file takes no value.
 * Boundary: the values only; the check itself is the app's (its upload service), and the AttachmentCard draws them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API, the contract shared); STA-3799 (the scanning and blocked states).
 */

/** Where a file's virus check stands. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels.
export const AttachmentScan = Object.freeze(["scanning", "blocked"] as const);

/** One state of a file's virus check. */
export type AttachmentScan = (typeof AttachmentScan)[number];
