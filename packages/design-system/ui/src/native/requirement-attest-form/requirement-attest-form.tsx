/**
 * Stackra file contract:
 * Purpose: the native `RequirementAttestForm`: the attested question of a store requirement with the field its answer
 *          kind takes (a Switch for a confirmation, a TextField for a text, a URL TextField with the URL keyboard for a
 *          web address), and a submit button that spins while `onSubmit` runs. It checks the answer before it submits
 *          and says what is wrong under the field; a rejected submit shows the catalogue's failure line, announced.
 * Boundary: the web form's contract and checks on the native `Switch`, `TextField`, `Button` and `Text`; the question
 *           is the data's, every other word the `ui::requirements.*` catalogue's. A confirmation is submitted as
 *           `"yes"`. The server validates the answer again.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0520 (one main action); STA-3735; WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import type { ReactElement } from "react";
import { use, useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { isRequirementUrl } from "#core/functions/is-requirement-url.function";
import { localizedTextOf } from "#core/functions/localized-text-of.function";
import { useRequirementAction } from "#react/hooks/use-requirement-action";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import { DesignSystemContext } from "#native/design-system-provider/design-system-context";
import type { RequirementAttestFormProps } from "#native/requirement-attest-form/requirement-attest-form.props";
import { Switch } from "#native/switch/switch";
import { Text } from "#native/text/text";
import { TextField } from "#native/text-field/text-field";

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
  className,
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

  const submit = async () => {
    setIsTried(true);
    if (problem !== null || isPending || isDisabled) return;
    const outcome = await action.run("attest", () =>
      onSubmit(kind === "confirm" ? CONFIRMED : value.trim()),
    );
    if (!outcome.ok) AccessibilityInfo.announceForAccessibility(t(K.failed_attest));
  };

  return (
    <View {...rest} className={["gap-3", className ?? ""].filter(Boolean).join(" ")}>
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
        <Text type="small" tone="danger" accessibilityRole="alert">
          {t(K.failed_attest)}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button
          variant={isMainAction ? "core" : "primary"}
          isLoading={isPending}
          isDisabled={isDisabled}
          onPress={() => void submit()}
        >
          {t(K.submit_answer)}
        </Button>
      </View>
    </View>
  );
}
