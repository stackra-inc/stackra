/**
 * Stackra file contract:
 * Purpose: the "review" demo of the web assistant-draft-review: the assistant's tidied reply beside the original with Accept, Edit and Discard, and the working and error states.
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { Button, AssistantDraftReview, Text, useCatalogueText } from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_DRAFT_REVIEW_KEYS } from "#src/demos/free/assistant-draft-review/assistant-draft-review-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_DRAFT_REVIEW_KEYS.assistant_draft_review;

/** Assistant draft review: review. */
export default function Review() {
  const t = useCatalogueText(MESSAGES.en);
  const [field, setField] = useState(t(K.before));
  const [isOpen, setOpen] = useState(true);
  return (
    <div className="grid max-w-lg gap-4">
      {isOpen ? (
        <AssistantDraftReview
          before={field}
          after={t(K.after)}
          onAccept={(text) => {
            setField(text);
            setOpen(false);
          }}
          onDiscard={() => setOpen(false)}
        />
      ) : (
        <Button size="sm" variant="secondary" onPress={() => setOpen(true)}>
          {t(K.again)}
        </Button>
      )}
      <Text type="small" tone="muted">
        <bdi>{t(K.accepted, { text: field })}</bdi>
      </Text>
      <Text type="small" tone="muted">
        {t(K.working)}
      </Text>
      <AssistantDraftReview
        before={field}
        after=""
        status="working"
        title={t(K.working_title)}
        onAccept={() => undefined}
        onDiscard={() => undefined}
        onStop={() => undefined}
      />
      <Text type="small" tone="muted">
        {t(K.error)}
      </Text>
      <AssistantDraftReview
        before={field}
        after=""
        status="error"
        title={t(K.error_title)}
        onAccept={() => undefined}
        onDiscard={() => undefined}
        onRetry={() => undefined}
      />
    </div>
  );
}
