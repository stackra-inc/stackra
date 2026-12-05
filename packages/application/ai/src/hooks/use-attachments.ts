/**
 * Stackra file contract:
 * Purpose: `useAttachments()`, the attachments of the next send: the list of uploaded references and add, remove and
 *          clear, held to the public configuration (attachments on, at most `maxFiles`, at most `maxBytesPerFile`).
 * Boundary: a React hook with no DOM. It holds references only: the upload to the product's `FileStore`, the type
 *           check and the resize are the attachment pipeline's (phase 3). Without a configuration, attachments are
 *           off (fail closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 31); the approved kit plan, section 5 (`AttachmentsConfig`).
 */
import { useCallback, useState } from "react";

import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";
import { useAssistantContext } from "#hooks/use-assistant-context";

/**
 * The next send's attachments.
 *
 * @example
 * const { attachments, add } = useAttachments();
 * if (!add(uploaded)) showLimit();
 */
export function useAttachments(): {
  readonly attachments: readonly AttachmentRef[];
  readonly add: (attachment: AttachmentRef) => boolean;
  readonly remove: (id: string) => void;
  readonly clear: () => void;
} {
  const { config } = useAssistantContext();
  const [attachments, setAttachments] = useState<readonly AttachmentRef[]>([]);
  const rules = config?.attachments;
  const add = useCallback(
    (attachment: AttachmentRef): boolean => {
      if (rules?.enabled !== true || attachment.bytes > rules.maxBytesPerFile) return false;
      if (
        attachments.length >= rules.maxFiles ||
        attachments.some((item) => item.id === attachment.id)
      )
        return false;
      setAttachments([...attachments, attachment]);
      return true;
    },
    [attachments, rules],
  );
  return {
    attachments,
    add,
    remove: (id) => setAttachments(attachments.filter((item) => item.id !== id)),
    clear: () => setAttachments([]),
  };
}
