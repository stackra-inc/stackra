/**
 * Stackra file contract:
 * Purpose: `AssistantDateAsk`, natural-language dates in a date picker's popover: the person writes "next Friday" or
 *          "last month", the assistant proposes the day or the range, shown in full in the active locale, and Apply picks it.
 * Boundary: internal to DatePicker and DateRangePicker. A proposal outside the ISO calendar-day form is refused as
 *           nothing found; the picker's own bounds still apply to what is picked.
 * Runtime: browser
 * Governing contract: ADR 0507 (natural-language dates); ADR 0021.
 */
import { parseDate } from "@internationalized/date";
import type { ReactElement } from "react";
import { useLocale } from "react-aria-components";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantAskBox } from "#react/assistant-ask-box/assistant-ask-box";
import type { AssistantDateAskProps } from "#react/date-picker/assistant-date-ask.props";

/** An ISO calendar day. */
const DAY = /^\d{4}-\d{2}-\d{2}$/u;

/** A day or a range from words. */
export function AssistantDateAsk({
  slot,
  isRange,
  today,
  onPick,
}: AssistantDateAskProps): ReactElement {
  const t = useAssistantText();
  const { locale } = useLocale();
  const format = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(
      new Date(`${iso}T12:00:00Z`),
    );
  return (
    <AssistantAskBox<{ readonly start: string; readonly end?: string | undefined }>
      placeholder={t(
        isRange
          ? ASSISTANT_KEYS.ui.assistant.date_range_placeholder
          : ASSISTANT_KEYS.ui.assistant.date_placeholder,
      )}
      onAsk={async (text, signal) => {
        const proposal = await slot.run(
          "date",
          { text, locale, today: today.toString(), isRange },
          signal,
        );
        const isDay = (value: string | undefined) => value === undefined || DAY.test(value);
        return proposal && DAY.test(proposal.start) && isDay(proposal.end) ? proposal : null;
      }}
      renderProposal={(proposal) => (
        <p className="m-0 text-sm font-medium">
          {proposal.end
            ? `${format(proposal.start)} – ${format(proposal.end)}`
            : format(proposal.start)}
        </p>
      )}
      onApply={(proposal) =>
        onPick(parseDate(proposal.start), proposal.end ? parseDate(proposal.end) : undefined)
      }
    />
  );
}
