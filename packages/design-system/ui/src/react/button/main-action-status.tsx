/**
 * Stackra file contract:
 * Purpose: `MainActionStatus`, the polite live region beside a main action (`Button isMainAction`) that says "Done"
 *          once its work is done and the route ends in a check, so a screen reader hears what the check shows.
 * Boundary: web; beside the button, never inside it, so the words never join the button's name. The words come from
 *           the `ui` catalogue (`main_action.done`). Not exported from `./react`.
 * Runtime: browser
 * Governing contract: ADR 0520 (one main action); ADR 0403 (seven languages); WCAG 2.2 SC 4.1.3 (status messages).
 */
import type { ReactElement } from "react";
import { VisuallyHidden } from "react-aria-components";

import { MAIN_ACTION_KEYS } from "#core/constants/main-action-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";

/** The props of the live region. */
interface MainActionStatusProps {
  /** True once the work is done: the region says so. */
  readonly isDone: boolean;
}

/** The live region that says a main action is done. */
export function MainActionStatus({ isDone }: MainActionStatusProps): ReactElement {
  const t = useUiText();
  return (
    <VisuallyHidden role="status">
      {isDone ? t(MAIN_ACTION_KEYS.ui.main_action.done) : ""}
    </VisuallyHidden>
  );
}
