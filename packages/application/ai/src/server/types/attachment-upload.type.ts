/**
 * Stackra file contract:
 * Purpose: `AttachmentUpload`, what `AssistantServer.upload` answers: an accepted file's wire reference (its `id` is
 *          the `FileStore` key), its `store:<key>` link and, for an office file, its converted text; or the refusal
 *          (`acceptAttachment`'s reasons, `disabled` when the assistant or attachments are off or no `FileStore` is
 *          bound, and `rate_limited`).
 * Boundary: a type only. The reference is what the client sends back in `send.attachments`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `FileStore`; the amendment of 2026-12-05 for the joined branches).
 */
import type { AttachmentCheck } from "#contracts/types/attachment-check.type";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** The answer to one upload. */
export type AttachmentUpload =
  | {
      readonly ok: true;
      readonly ref: AttachmentRef;
      readonly link: string;
      readonly text?: string;
    }
  | Extract<AttachmentCheck, { readonly ok: false }>
  | { readonly ok: false; readonly reason: "rate_limited" };
