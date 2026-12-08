/**
 * Stackra file contract:
 * Purpose: the native `InlineError`: the inline form of the one error list, for a form or a section whose work failed,
 *          as on web. It is the house Alert in the danger tone with the catalogue's words for the kind `failureOf`
 *          sorts the error into (what happened, then what to do) and that kind's one next step as its button, the same
 *          words and step a failure toast and an ErrorState show.
 * Boundary: composes the native Alert and Button; the Alert is an assertive live region. The step button is drawn only
 *           when the app says what it does (`onStep`) and the kind has a step. A caller's own title wins over the
 *           catalogue's, and then only its own description is shown.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0140 (error envelope); STA-3746 (one error list, owner approval
 *          2026-12-08); WCAG 2.2 SC 3.3.1 and 4.1.3.
 */
import type { ReactElement } from "react";

import { useFailure } from "#react/hooks/use-failure";
import { Alert } from "#native/alert/alert";
import { Button } from "#native/button/button";
import type { InlineErrorProps } from "#native/inline-error/inline-error.props";

/** An error inline, in the error list's words, with its one next step. */
export function InlineError({
  error,
  codes,
  title,
  description,
  onStep,
  ...rest
}: InlineErrorProps): ReactElement {
  const listed = useFailure(error, { codes });
  const { step } = listed.failure;
  // The words are the error list's when the caller gave no title of its own.
  const isListed = title === undefined;
  return (
    <Alert
      {...rest}
      tone="danger"
      title={title ?? listed.title}
      description={isListed ? (description ?? listed.description) : description}
      actions={
        onStep === undefined || listed.stepLabel === undefined ? undefined : (
          <Button size="sm" variant="secondary" onPress={() => onStep(step)}>
            {listed.stepLabel}
          </Button>
        )
      }
    />
  );
}
