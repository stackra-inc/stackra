/**
 * Stackra file contract:
 * Purpose: the web `FailureText`, one word of a failure toast in the reader's language (its title, its description or
 *          its step's label), read when the toast renders, since `toast.failure` runs outside React and cannot read the
 *          catalogue itself.
 * Boundary: internal, not in the `react` barrel.
 * Runtime: browser
 * Governing contract: ADR 0080; ADR 0403; STA-3746 (one error list).
 */
import type { ReactElement } from "react";

import { useUiText } from "#react/hooks/use-ui-text";
import type { FailureTextProps } from "#react/toast/failure-text.props";

/** A failure's word in the reader's language. */
export function FailureText({ word }: FailureTextProps): ReactElement {
  const t = useUiText();
  return <>{t(word)}</>;
}
