/**
 * Stackra file contract:
 * Purpose: `decisionFieldsOf(decision, locale, t)`, the input rows an approval card shows for a decision: its amount in
 *          the reader's own currency layout, then each field change as "before → after".
 * Boundary: pure; the web and native `DecisionCard` both call it, so a decision reads the same on both. The amount is a
 *           decimal string on the wire and Intl formats it exactly, never through a float.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23, 24 and 44).
 */
import type { DecisionRequest } from "@stackra/ai/contracts";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { BlocksText } from "#core/types/blocks-text.type";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/**
 * The rows of a decision's input, in order.
 *
 * @param decision - the decision the run waits on.
 * @param locale - the reader's locale, for the currency layout.
 * @param t - the package's translator.
 * @returns the label and value of each row.
 * @example
 * decisionFieldsOf({ ...decision, preview: { amount: { value: "40.00", currency: "SAR" } } }, "en", t);
 * // [{ label: "Amount", value: "SAR 40.00" }]
 */
export function decisionFieldsOf(
  decision: DecisionRequest,
  locale: string,
  t: BlocksText,
): readonly { readonly label: string; readonly value: string }[] {
  const preview = decision.preview;
  const amount = preview?.amount;
  return [
    ...(amount === undefined
      ? []
      : [
          {
            label: t(K.amount),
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
}
