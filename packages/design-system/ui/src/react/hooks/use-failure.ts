/**
 * Stackra file contract:
 * Purpose: `useFailure(error, options)`, the error list in the reader's language: the failure `failureOf` sorts the
 *          error into, and the catalogue's title, description and next-step label for it, so a toast, an inline error
 *          and an ErrorState on either runtime say the same words.
 * Boundary: in the shared React layer, exported from both entries; the classifier and the keys are pure and in `core/`.
 *           The words come from `useUiText`, so a caller's own `I18nProvider` catalogue wins and English answers
 *           without one.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); ADR 0080; ADR 0403; STA-3746 (one error list).
 */
import type { Failure } from "#contracts/types/failure.type";
import type { FailureOptions } from "#contracts/types/failure-options.type";
import { failureOf } from "#core/functions/failure-of.function";
import { failureWordsOf } from "#core/functions/failure-words-of.function";
import { useUiText } from "#react/hooks/use-ui-text";

/** No options: the built-in table alone. */
const NO_OPTIONS: FailureOptions = Object.freeze({});

/**
 * The failure of `error` and its words.
 *
 * @example
 * const { failure, title, description, stepLabel } = useFailure(error);
 */
export function useFailure(
  error: unknown,
  options: FailureOptions = NO_OPTIONS,
): {
  readonly failure: Failure;
  readonly title: string;
  readonly description: string;
  readonly stepLabel: string | undefined;
} {
  const t = useUiText();
  const failure = failureOf(error, options);
  const words = failureWordsOf(failure);
  return {
    failure,
    title: t(words.title),
    description: t(words.description),
    stepLabel: words.step === undefined ? undefined : t(words.step),
  };
}
