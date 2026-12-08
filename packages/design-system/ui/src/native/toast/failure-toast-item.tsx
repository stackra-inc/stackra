/**
 * Stackra file contract:
 * Purpose: the native `FailureToastItem`, the toast `toast.failure` shows: the house ToastItem in the danger tone with
 *          the failure's words in the reader's language (its kind's title and description), and its next step as the
 *          action when the app says what the step does. The words are read when the toast renders, since
 *          `toast.failure` runs outside React and cannot read the catalogue itself.
 * Boundary: internal, not in the `native` barrel; `toast.failure` hands it to the bridge as the toast's component.
 * Runtime: react-native
 * Governing contract: ADR 0080; ADR 0403; ADR 0312; STA-3746 (one error list).
 */
import type { ReactElement } from "react";

import { useUiText } from "#react/hooks/use-ui-text";
import type { FailureToastItemProps } from "#native/toast/failure-toast-item.props";
import { ToastItem } from "#native/toast/toast-item";

/** A failure toast in the reader's language. */
export function FailureToastItem({
  toast,
  words,
  step,
  onStep,
  dismissLabel,
  variant,
}: FailureToastItemProps): ReactElement {
  const t = useUiText();
  return (
    <ToastItem
      toast={toast}
      tone="danger"
      title={t(words.title)}
      description={t(words.description)}
      action={
        words.step === undefined || onStep === undefined
          ? undefined
          : { label: t(words.step), onPress: () => onStep(step) }
      }
      dismissLabel={dismissLabel}
      variant={variant}
    />
  );
}
