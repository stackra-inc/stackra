/**
 * Stackra file contract:
 * Purpose: the native `TextField` on HeroUI Native's TextField, Label, Input, Description and FieldError: one component
 *          that draws the label, the input, the description and the error message, maps the shared field contract
 *          (`onChange` to `onChangeText`, `isReadOnly` to `readOnly`, `type` to the keyboard, the masking and the
 *          capitalisation, a string `label` to the input's accessible name, `isFullWidth`, one default each for `primary`
 *          and full width) and passes every other React Native text input prop through to the input.
 * Boundary: no styling of its own beyond `self-start` when the field is not full width; the look is HeroUI Native's.
 *           `className` styles the root, not the input, so a caller lays the field out as on web. A text input has no
 *           required state to announce and no form name, so `isRequired` is the label's asterisk only and `name` is the
 *           key a form adapter binds; neither reaches the input. As on web, the description is hidden while the field
 *           is invalid, so the error replaces it.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0165 (HeroUI Native on native); ADR 0055
 *          (forms: one field contract); owner decision 6 of STA-350 (thin wrappers).
 */
import { useState, type ReactElement } from "react";
import { Description, FieldError, Input, Label, TextField as HeroTextField } from "heroui-native";

import { omitUndefined } from "#core/functions/omit-undefined.function";
import { useAssistant } from "#react/hooks/use-assistant";
import { AssistantFieldAssist } from "#native/assistant-field-assist/assistant-field-assist";
import type { TextFieldProps } from "#native/text-field/text-field.props";
import { TEXT_INPUT_TYPE_PROPS } from "#native/text-field/text-input-type-props.constant";

/**
 * A labelled single-line text field. A field without a string `label` needs an `accessibilityLabel`. Pair `value` with
 * `onChange` to control it, or give `defaultValue` and let it keep its own text; `onChange` receives the new string.
 */
export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  variant = "primary",
  type = "text",
  isFullWidth = true,
  isRequired,
  isInvalid,
  isDisabled,
  isReadOnly,
  value,
  defaultValue,
  onChange,
  // `name` is the form adapter's key; a native text input has no form to submit under it. It keys the assistant's setting.
  name,
  ai,
  className,
  accessibilityLabel,
  ...rest
}: TextFieldProps): ReactElement {
  // The assistant only on plain text (ADR 0507 decision 1): never a password, phone, email or link, nor a field that cannot change.
  const assistant = useAssistant(
    { field: name },
    ai !== false && type === "text" && !isReadOnly && !isDisabled,
  );
  const [own, setOwn] = useState(defaultValue ?? "");
  // shortcut: shown from the first focus on (touch has no hover); hide on blur once a tap on the menu cannot blur first.
  const [hasFocused, setHasFocused] = useState(false);
  const text = value ?? own;
  const change = (next: string) => {
    setOwn(next);
    onChange?.(next);
  };
  const assistantInput = assistant
    ? {
        value: text,
        onChangeText: change,
        onFocus: (event: Parameters<NonNullable<typeof rest.onFocus>>[0]) => {
          setHasFocused(true);
          rest.onFocus?.(event);
        },
      }
    : { value, defaultValue, onChangeText: onChange };
  const input = (
    <Input
      {...TEXT_INPUT_TYPE_PROPS[type]}
      accessibilityLabel={accessibilityLabel ?? (typeof label === "string" ? label : undefined)}
      placeholder={placeholder}
      variant={variant}
      readOnly={isReadOnly}
      {...rest}
      {...assistantInput}
    />
  );
  return (
    <HeroTextField
      {...omitUndefined({ isRequired, isInvalid, isDisabled })}
      className={[isFullWidth ? "" : "self-start", className].filter(Boolean).join(" ")}
    >
      {label == null ? null : <Label>{label}</Label>}
      {assistant ? (
        <AssistantFieldAssist
          slot={assistant}
          field={name}
          text={text}
          onAccept={change}
          isShown={hasFocused}
        >
          {input}
        </AssistantFieldAssist>
      ) : (
        input
      )}
      {description == null ? null : <Description hideOnInvalid>{description}</Description>}
      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
    </HeroTextField>
  );
}
