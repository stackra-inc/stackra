/**
 * Stackra file contract:
 * Purpose: `OptionText`, the text of one list box option that has a description line: the label over the description,
 *          both plain spans, so React Aria names the option by all its visible text, label then description.
 * Boundary: internal to the `./react` entry (Listbox, Select, ComboBox, Autocomplete, EntityPicker draw it); not
 *           exported. It deliberately uses no React Aria `Text` slots: a `slot="label"` makes the option
 *           `aria-labelledby` the label alone and a `slot="description"` moves the second line to `aria-describedby`,
 *           which leaves visible text outside the accessible name, and axe's label-in-name rule
 *           (`label-content-name-mismatch`, WCAG 2.5.3) then fails the option (STA-3480). HeroUI's `description`
 *           class keeps the second line's look; the type-ahead still reads the option's `textValue` (its label).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (text slots); WAI-ARIA APG listbox; WCAG 2.2 SC 2.5.3;
 *          STA-3480.
 */
import type { ReactElement, ReactNode } from "react";

/** Props of {@link OptionText}. */
type OptionTextProps = {
  /** The option's label, the first line. */
  readonly label: ReactNode;
  /** The option's second line, such as a person's email or a choice's explanation. */
  readonly description: ReactNode;
};

/**
 * The label over the description of one option, both inside the option's accessible name.
 *
 * @example
 * <ListBox.Item id={item.id} textValue={item.label}>
 *   <OptionText label={item.label} description={item.description} />
 * </ListBox.Item>
 */
export function OptionText({ label, description }: OptionTextProps): ReactElement {
  return (
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {/* A space between the lines, so the name reads "Draft Not sent yet", not "DraftNot sent yet"; a flex column
          draws no whitespace between its items, so the look does not change. */}{" "}
      <span className="description">{description}</span>
    </span>
  );
}
