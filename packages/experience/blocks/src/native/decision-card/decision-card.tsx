/**
 * Stackra file contract:
 * Purpose: `DecisionCard` (native), a decision the run waits on, on a phone: the native `ApprovalCard` titled by the
 *          preview (or the decision kind's words), with its lines, amount and field changes, the minutes left and
 *          whether it can be undone; Approve, Change with a note, and Reject answer with the decision's token.
 * Boundary: the input rows come from `decisionFieldsOf`, shared with the web. The card sends nothing itself:
 *           `onDecide` hands the answer to the client, and past `expiresAt` the card offers no button.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 23, 24 and 44); STA-3326; STA-3327.
 */
import { DecisionChoice } from "@stackra/ai/contracts";
import { useLocale } from "@stackra/i18n/react";
import { ApprovalCard } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { decisionFieldsOf } from "#core/functions/decision-fields-of.function";
import type { DecisionCardProps } from "#native/decision-card/decision-card.props";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A decision to approve, change or reject, on a phone. */
export function DecisionCard({ decision, onDecide, isPending }: DecisionCardProps): ReactElement {
  const t = useNativeBlocksText();
  const { locale } = useLocale();
  const { kind, token, expiresAt, undoable, preview } = decision;
  const decide = (choice: DecisionChoice, note?: string) =>
    void onDecide(
      note === undefined ? { token, decision: choice } : { token, decision: choice, note },
    );
  return (
    <ApprovalCard
      title={preview?.title ?? t(K[`decision_${kind}`])}
      fields={decisionFieldsOf(decision, locale, t)}
      lines={preview?.lines ?? []}
      status="requested"
      expiresAt={expiresAt}
      undoable={undoable}
      isPending={isPending}
      onApprove={() => decide(DecisionChoice.Approve)}
      onChange={(note) => decide(DecisionChoice.Change, note)}
      onDeny={() => decide(DecisionChoice.Reject)}
    />
  );
}
