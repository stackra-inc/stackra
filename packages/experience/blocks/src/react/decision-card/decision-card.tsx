/**
 * Stackra file contract:
 * Purpose: `DecisionCard`, one decision put to the person, drawn as `@stackra/ui`'s `ApprovalCard`: the preview's
 *          title (or the kind's own words), its lines, its amount in the reader's currency format and its field
 *          changes, the minutes left before it expires and whether it can be undone, with Approve, Change (a note the
 *          model sees) and Reject.
 * Boundary: presentation over the kit's `DecisionRequest`; it sends nothing itself: `onDecide` gets the token and the
 *           choice, and the client sends the `decide` message (ADR 0538 decisions 23 and 24). An amount is a decimal
 *           string formatted as written, never through a float. A field change reads in the reader's direction.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 23, 24 and 44); ADR 0021 (a write waits for a person).
 */
import { DecisionChoice } from "@stackra/ai/contracts";
import { ApprovalCard } from "@stackra/ui/react";
import type { ReactElement } from "react";
import { useLocale } from "react-aria-components";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { DecisionCardProps } from "#react/decision-card/decision-card.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A decision for the person. */
export function DecisionCard({ decision, onDecide, isPending }: DecisionCardProps): ReactElement {
  const t = useBlocksText();
  const { locale } = useLocale();
  const { kind, token, expiresAt, undoable, preview } = decision;
  const amount = preview?.amount;
  const fields = [
    ...(amount === undefined
      ? []
      : [
          {
            label: t(K.amount),
            // Intl formats a decimal string exactly (no float), in the reader's own currency layout.
            value: new Intl.NumberFormat(locale, {
              style: "currency",
              currency: amount.currency,
            }).format(amount.value as `${number}`),
          },
        ]),
    ...(preview?.diff ?? []).map((change) => ({
      label: change.path,
      value: t(K.diff_change, { before: change.before ?? "", after: change.after ?? "" }),
    })),
  ];
  const decide = (choice: DecisionChoice, note?: string) =>
    void onDecide(
      note === undefined ? { token, decision: choice } : { token, decision: choice, note },
    );
  return (
    <div data-slot="decision-card" data-kind={kind} data-token={token}>
      <ApprovalCard
        title={preview?.title ?? t(K[`decision_${kind}`])}
        fields={fields}
        lines={preview?.lines ?? []}
        status="requested"
        expiresAt={expiresAt}
        undoable={undoable}
        isPending={isPending}
        onApprove={() => decide(DecisionChoice.Approve)}
        onChange={(note) => decide(DecisionChoice.Change, note)}
        onDeny={() => decide(DecisionChoice.Reject)}
      />
    </div>
  );
}
