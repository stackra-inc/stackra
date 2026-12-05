/**
 * Stackra file contract:
 * Purpose: the "decisions" demo of the web assistant (@stackra/blocks): a refund waiting for the person as a
 *          `DecisionCard` (approve, change with a note, or reject; ten minutes left; it cannot be undone) beside the
 *          person's past conversations in a `ConversationsPane`.
 * Boundary: a demo with no props: the blocks and local state only; the decision answers nothing on a network, it is
 *           shown as answered. Every word from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decisions 23, 24 and 32).
 */
import { ConversationsPane, DecisionCard } from "@stackra/blocks/assistant";
import { useCatalogueText } from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ASSISTANT_WIDGET_KEYS } from "#src/demos/free/assistant-widget/assistant-widget-keys.constant";

/** The demo's keys. */
const K = ASSISTANT_WIDGET_KEYS.assistant_widget.decisions;

/** Assistant widget: a decision and the past conversations. */
export default function Decisions() {
  const t = useCatalogueText(MESSAGES.en);
  const [expiresAt] = useState(() => new Date(Date.now() + 10 * 60_000).toISOString());
  const [selected, setSelected] = useState("late");
  const [answered, setAnswered] = useState<string | null>(null);
  return (
    <div className="grid w-full gap-4 md:grid-cols-[16rem_1fr]">
      <ConversationsPane
        conversations={[
          { id: "late", title: t(K.late), updatedAt: expiresAt },
          { id: "refund", title: t(K.refund_thread), updatedAt: expiresAt },
          { id: "stock", title: t(K.stock), updatedAt: "2026-11-30T09:00:00Z" },
        ]}
        selectedId={selected}
        onSelect={setSelected}
        onNew={() => setSelected("")}
      />
      {answered === null ? (
        <DecisionCard
          decision={{
            kind: "approval",
            token: "apr_demo",
            expiresAt,
            undoable: false,
            preview: {
              title: t(K.refund),
              lines: [t(K.refund_line)],
              amount: { value: "40.50", currency: "SAR" },
            },
          }}
          onDecide={(answer) => {
            setAnswered(answer.decision);
            return true;
          }}
        />
      ) : (
        <p className="m-0 text-sm text-muted" data-answer={answered}>
          {t(K.refund)}
        </p>
      )}
    </div>
  );
}
