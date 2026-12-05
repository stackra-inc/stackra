/**
 * Stackra file contract:
 * Purpose: `AnswerDraft`, the web renderer of `answer.draft`: a draft message, email, post or note with its
 *          recipients and subject, and a button that copies its text; nothing is sent from here.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). Recipients are record handles, shown as written.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { CopyButton } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The heading of each channel. */
const CHANNEL = Object.freeze({
  message: K.draft_message,
  email: K.draft_email,
  post: K.draft_post,
  note: K.draft_note,
} as const);

/** A draft for the person to send themselves. */
export function AnswerDraft({
  channel,
  to,
  subject,
  body,
}: AnswerBlockProps<"answer.draft">): ReactElement {
  const t = useBlocksText();
  const heading = t(CHANNEL[channel]);
  return (
    <section
      aria-label={heading}
      data-slot="answer-draft"
      data-channel={channel}
      className="grid gap-2 rounded-[var(--radius-container)] border border-separator bg-surface p-3 text-sm"
    >
      <header className="flex items-center justify-between gap-2">
        <span className="font-medium">{heading}</span>
        <CopyButton value={body} label={t(K.copy)} />
      </header>
      {to === undefined || to.length === 0 ? null : (
        <p className="m-0 text-xs text-muted">
          {t(K.to)}: <span dir="auto">{to.join(", ")}</span>
        </p>
      )}
      {subject === undefined ? null : (
        <p className="m-0 text-xs text-muted">
          {t(K.subject)}: <span dir="auto">{subject}</span>
        </p>
      )}
      <p dir="auto" className="m-0 whitespace-pre-wrap">
        {body}
      </p>
    </section>
  );
}
