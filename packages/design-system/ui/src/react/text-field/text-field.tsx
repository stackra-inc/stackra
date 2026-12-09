/**
 * Stackra file contract:
 * Purpose: the web `TextField` on HeroUI v3's TextField: one component that draws the label, the input, the
 *          description and the error message of a single-line text field, maps the shared field contract (`isFullWidth`
 *          to `fullWidth`, one default each for `primary` and full width) and passes every other React Aria text field
 *          prop (`type`, `autoComplete`, `maxLength`, `validate`, `className`, `aria-label`) through to HeroUI's root.
 *          With the AI module installed and the assistant on, a plain `text` field gets the assistant's actions (`AssistantFieldAssist`), and
 *          a field the assistant filled in a form shows the review marker.
 * Boundary: no styling of its own; the look is HeroUI's, themed by `@stackra/tokens`. The label, description and error
 *           are tied to the input by React Aria, so the name, the hint and the error are read with the field. HeroUI
 *           hides the description while the field is invalid, so the error replaces it. With the assistant the field keeps its
 *           own text when uncontrolled, so an accepted draft can land in it.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0165 (UI contract, HeroUI v3 on web); ADR 0055
 *          (forms: one field contract); owner decision 6 of STA-350 (thin wrappers); ADR 0507 (the `ai` slot).
 */
import { useContext, useState, type ReactElement } from "react";
import { Description, FieldError, Input, Label, TextField as HeroTextField } from "@heroui/react";

import { omitUndefined } from "#core/functions/omit-undefined.function";
import { AssistantReviewContext } from "#react/hooks/assistant-review-context";
import { useAssistant } from "#react/hooks/use-assistant";
import { AssistantMarker } from "#react/assistant-marker/assistant-marker";
import { contentWidthClassName } from "#react/text-field/content-width-class-name.function";
import { AssistantFieldAssist } from "#react/text-field/assistant-field-assist";
import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import type { TextFieldProps } from "#react/text-field/text-field.props";

/**
 * A labelled single-line text field. A field without a visible `label` needs an `aria-label`. Pair `value` with
 * `onChange` to control it, or give `defaultValue` and let it keep its own text; `onChange` receives the new string.
 */
export function TextField({ ai, ...props }: TextFieldProps): ReactElement {
  const assistant = useAssistant(
    { field: props.name },
    ai !== false && (props.type ?? "text") === "text",
  );
  const needsReview = useContext(AssistantReviewContext).has(props.name ?? "");
  return assistant ? (
    <AssistantTextField assistant={assistant} needsReview={needsReview} {...props} />
  ) : (
    <PlainTextField needsReview={needsReview} {...props} />
  );
}

/** The field without the assistant. */
function PlainTextField({
  label,
  description,
  errorMessage,
  placeholder,
  variant = "primary",
  isFullWidth = true,
  needsReview,
  ...rest
}: TextFieldProps & { readonly needsReview: boolean }): ReactElement {
  return (
    <HeroTextField
      {...omitUndefined(rest)}
      {...(isFullWidth ? {} : { className: contentWidthClassName(rest.className) })}
      variant={variant}
      fullWidth={isFullWidth}
    >
      {label == null ? null : <Label>{label}</Label>}
      <Input {...omitUndefined({ placeholder })} />
      {needsReview ? <AssistantMarker needsReview /> : null}
      {description == null ? null : <Description>{description}</Description>}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </HeroTextField>
  );
}

/** The field with the assistant's actions; it holds its own text when uncontrolled. */
function AssistantTextField({
  assistant,
  label,
  description,
  errorMessage,
  placeholder,
  variant = "primary",
  isFullWidth = true,
  needsReview,
  value,
  defaultValue,
  onChange,
  ...rest
}: TextFieldProps & {
  readonly assistant: AssistantSlot;
  readonly needsReview: boolean;
}): ReactElement {
  const [own, setOwn] = useState(defaultValue ?? "");
  const text = value ?? own;
  const change = (next: string) => {
    setOwn(next);
    onChange?.(next);
  };
  return (
    <HeroTextField
      {...omitUndefined(rest)}
      {...(isFullWidth ? {} : { className: contentWidthClassName(rest.className) })}
      value={text}
      onChange={change}
      variant={variant}
      fullWidth={isFullWidth}
    >
      {label == null ? null : <Label>{label}</Label>}
      <AssistantFieldAssist
        slot={assistant}
        field={rest.name}
        value={text}
        onChange={change}
        isMultiline={false}
      >
        <Input className="pe-10" {...omitUndefined({ placeholder })} />
      </AssistantFieldAssist>
      {needsReview ? <AssistantMarker needsReview /> : null}
      {description == null ? null : <Description>{description}</Description>}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </HeroTextField>
  );
}
