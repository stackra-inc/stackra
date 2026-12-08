/**
 * Stackra file contract:
 * Purpose: the web `ErrorState`: the page a route's error file shows: an icon for the `kind` of failure
 *          (unauthenticated, forbidden, not found, unexpected), a title, a description, the error's message as
 *          details (outside production, or in production when `isMessageShown` says it is safe), a retry button and further `actions`.
 *          Given the `error` and no `title`, it reads the one error list: the catalogue's words for the kind
 *          `failureOf` sorts the error into, that kind's one next step (drawn when the app says what it does through
 *          `onStep`), and the reference support finds the failure by, under the message with a copy button.
 * Boundary: HeroUI v3 has no error-state component, so this is the documented adapted form on free parts, laid out by
 *           the shared internal `StateLayout`. A caller's own title and description win over the catalogue's. The page
 *           is a live region (`alert`, assertive), so a failure that replaces content is read out at once; one already
 *           on the page at load is not, which is what the route's own focus handling is for. The stack is shown
 *           outside production only, and always left to right, because a stack trace is code; the reference is
 *           isolated so it reads left to right inside an Arabic line.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3, decision 5: adapted form); ADR 0303 (decision 7); ADR 0313 (decisions 1
 *          and 6); ADR 0140 (error envelope); STA-3746 (one error list, and STA-3360's reference code); WCAG 2.2 SC
 *          1.3.1 and 4.1.3.
 */
import type { ReactElement } from "react";
import { ERROR_STATE_KIND_BY_FAILURE } from "#core/constants/error-state-kind-by-failure.constant";
import { FAILURE_KEYS } from "#core/constants/failure-keys.constant";
import { STATE_ICON } from "#core/constants/state-icon.constant";
import { errorDetailsOf } from "#core/functions/error-details-of.function";
import { liveRegionOf } from "#core/functions/live-region-of.function";
import { Button } from "#react/button/button";
import { CopyButton } from "#react/copy-button/copy-button";
import { useFailure } from "#react/hooks/use-failure";
import { useUiText } from "#react/hooks/use-ui-text";
import { StateLayout } from "#react/state-layout/state-layout";
import { Text } from "#react/text/text";
import type { ErrorStateProps } from "#react/error-state/error-state.props";

/** A failure, named by its kind, with the error's message (outside production, or when `isMessageShown`), a retry and further actions, announced at once. */
export function ErrorState({
  kind,
  error,
  isMessageShown,
  retry,
  actions,
  headingLevel = 1,
  title,
  description,
  reference,
  onStep,
  codes,
  ...rest
}: ErrorStateProps): ReactElement {
  const t = useUiText();
  const listed = useFailure(error, { codes });
  const { failure } = listed;
  // The words are the error list's when the caller gave no title of its own.
  const isListed = title === undefined;
  const screen = kind ?? (isListed ? ERROR_STATE_KIND_BY_FAILURE[failure.kind] : "unexpected");
  const isProduction = process.env.NODE_ENV === "production";
  // A server or driver message is an internal, so in production it is shown only when the app marks it as safe.
  const details = (isMessageShown ?? !isProduction) ? errorDetailsOf(error) : undefined;
  const shownReference = reference ?? failure.reference;
  const { step } = failure;
  // A `retry` the caller gave already is the retry step.
  const stepButton =
    onStep === undefined ||
    listed.stepLabel === undefined ||
    (step === "retry" && retry !== undefined) ? null : (
      <Button variant="secondary" onPress={() => onStep(step)}>
        {listed.stepLabel}
      </Button>
    );
  return (
    <StateLayout
      {...rest}
      {...liveRegionOf("danger")}
      data-kind={screen}
      {...(error === undefined ? {} : { "data-failure": failure.kind })}
      title={title ?? listed.title}
      description={isListed ? (description ?? listed.description) : description}
      defaultIcon={STATE_ICON[screen]}
      headingLevel={headingLevel}
      actions={
        retry === undefined && stepButton === null && actions == null ? undefined : (
          <>
            {retry === undefined ? null : <Button onPress={retry.onPress}>{retry.label}</Button>}
            {stepButton}
            {actions}
          </>
        )
      }
    >
      {details === undefined ? null : (
        <div
          data-slot="error-state-details"
          className="w-full max-w-prose rounded-[var(--radius-control)] border border-separator p-3 text-start"
        >
          <Text type="small" className="break-words">
            {details.message}
          </Text>
          {details.stack === undefined || isProduction ? null : (
            <pre dir="ltr" className="mt-2 text-xs break-words whitespace-pre-wrap">
              {details.stack}
            </pre>
          )}
        </div>
      )}
      {shownReference === undefined ? null : (
        <div data-slot="error-state-reference" className="flex items-center gap-1">
          <Text type="small" tone="muted" className="select-all">
            {t(FAILURE_KEYS.ui.failure.reference, { reference: `⁨${shownReference}⁩` })}
          </Text>
          <CopyButton
            size="sm"
            value={shownReference}
            label={t(FAILURE_KEYS.ui.failure.copy_reference)}
          />
        </div>
      )}
    </StateLayout>
  );
}
