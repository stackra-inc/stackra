/**
 * Stackra file contract:
 * Purpose: the web `RequirementAttestForm`: the attested question of a store requirement with the field its answer
 *          kind takes (a Switch for a confirmation, a TextField for a text, a URL TextField for a web address), and a
 *          submit button that spins while `onSubmit` runs. It checks the answer before it submits (the switch on, the
 *          text not blank, the URL a full `https:` or `http:` address) and says what is wrong under the field; a
 *          rejected submit shows the catalogue's failure line as an alert.
 * Boundary: builds on `Switch`, `TextField`, `Button`, `Stack` and `Text`; the question is the data's, every other
 *           word the `ui::requirements.*` catalogue's. A confirmation is submitted as `"yes"`. The server validates
 *           the answer again.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0520 (one main action); STA-3735; WCAG 2.2 SC 3.3.1, 3.3.2, 4.1.3.
 */
import type { FormEvent, ReactElement } from "react";
import { use, useState } from "react";

import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { isRequirementUrl } from "#core/functions/is-requirement-url.function";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { Button } from "#react/button/button";
import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Stack } from "#react/layout/stack";
import type { RequirementAttestFormProps } from "#react/requirement-attest-form/requirement-attest-form.props";
import { Switch } from "#react/switch/switch";
import { Text } from "#react/text/text";
import { TextField } from "#react/text-field/text-field";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/** The answer a ticked confirmation is recorded as. */
const CONFIRMED = "yes";

/**
 * The attested question of a requirement and its answer field.
 *
 * @example
 * <RequirementAttestForm attestation={item.attestation} answer={item.answer} onSubmit={(answer) => attest(item.id, answer)} />
 */
export function RequirementAttestForm({
  attestation,
  answer,
  locale,
  isMainAction = true,
  isDisabled = false,
  onSubmit,
  ...rest
}: RequirementAttestFormProps): ReactElement {
  const t = useUiText();
  // The provider's locale is read on every render (a hook), then the caller's `locale` wins over it.
  const provided = use(DesignSystemContext)?.locale;
  const active = locale ?? provided ?? "en";
  const action = useRequirementAction();
  const kind = attestation.answerKind;
  const [value, setValue] = useState(answer ?? "");
  const [isChecked, setIsChecked] = useState(kind === "confirm" && answer === CONFIRMED);
  // The error shows once a submit was tried, then follows the value as it is corrected.
  const [isTried, setIsTried] = useState(false);
  const question = localizedTextOf(attestation.question, active);
  const isPending = action.pending === "attest";

  const problem =
    kind === "confirm"
      ? isChecked
        ? null
        : t(K.confirm_required)
      : kind === "url"
        ? isRequirementUrl(value)
          ? null
          : t(K.url_invalid)
        : value.trim() === ""
          ? t(K.text_required)
          : null;
  const isInvalid = isTried && problem !== null;

  const submit = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setIsTried(true);
    if (problem !== null || isPending || isDisabled) return;
    void action.run("attest", () => onSubmit(kind === "confirm" ? CONFIRMED : value.trim()));
  };

  return (
    <form {...rest} noValidate data-slot="requirement-attest-form" onSubmit={submit}>
      <Stack gap="sm">
        {kind === "confirm" ? (
          <Switch
            label={question}
            value={isChecked}
            onChange={setIsChecked}
            isInvalid={isInvalid}
            errorMessage={problem}
            isDisabled={isDisabled || isPending}
          />
        ) : (
          <TextField
            label={question}
            type={kind === "url" ? "url" : "text"}
            value={value}
            onChange={setValue}
            isRequired
            isInvalid={isInvalid}
            errorMessage={problem}
            isDisabled={isDisabled || isPending}
            ai={false}
          />
        )}
        {action.failed === "attest" ? (
          <Text type="small" tone="danger" role="alert">
            {t(K.failed_attest)}
          </Text>
        ) : null}
        <Stack gap="none" align="start">
          <Button
            variant={isMainAction ? "core" : "primary"}
            isLoading={isPending}
            isDisabled={isDisabled}
            onPress={() => submit()}
          >
            {t(K.submit_answer)}
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}
