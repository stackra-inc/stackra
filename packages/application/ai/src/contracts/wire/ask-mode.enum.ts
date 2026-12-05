/**
 * Stackra file contract:
 * Purpose: `AskMode`, how the person answers a question the assistant asks (`data-ask`): one choice, several
 *          choices, yes or no, or typed text.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). `single` and `multiple` carry 2 to 6 options; `yes_no`
 *           and `text` carry none (the renderer draws the two buttons or the field).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 11); the approved kit plan, section 8.1.
 */
import { Enum } from "@stackra/contracts";

/**
 * An ask's answer form.
 *
 * @example
 * if (ask.mode === AskMode.Text) showField(ask.question);
 */
export const AskMode = Enum.of({
  /** Pick one option. */
  Single: "single",
  /** Pick one or more options, up to `max`. */
  Multiple: "multiple",
  /** Yes or no. */
  YesNo: "yes_no",
  /** Type a short reply. */
  Text: "text",
});

/** One of the codes above. */
export type AskMode = Enum.Value<typeof AskMode>;
