/**
 * Stackra file contract:
 * Purpose: `attachmentStatusOf({ error, progress, scan })`, the one state an AttachmentCard draws: a failed upload
 *          first, then an upload under way, then a file the virus check blocked, then a check under way, else `done`.
 *          Both runtimes read it, so a card means the same thing on web and native.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same rule on web and native); STA-1371; STA-3799.
 */
import type { AttachmentScan } from "#contracts/enums/attachment-scan.enum";
import type { AttachmentStatus } from "#core/types/attachment-status.type";

/**
 * The state an AttachmentCard draws.
 * @example
 * attachmentStatusOf({ scan: "scanning" }); // "scanning"
 */
export function attachmentStatusOf({
  error,
  progress,
  scan,
}: {
  readonly error?: string | undefined;
  readonly progress?: number | undefined;
  readonly scan?: AttachmentScan | undefined;
}): AttachmentStatus {
  if (error !== undefined) return "error";
  if (progress !== undefined) return "uploading";
  return scan ?? "done";
}
