/**
 * Stackra file contract:
 * Purpose: the web `RequirementStatusChip`: a store requirement's state as a soft Chip with the state's icon and word
 *          (not started, in progress, waiting on the store, done) in the state's tone, named "Status: <word>" for
 *          assistive technology.
 * Boundary: builds on `#react/chip/chip`; the tone and icon are `REQUIREMENT_STATUS_LOOK`'s and the words the
 *           `ui::requirements.*` catalogue's, unless the caller passes `label`. The icon and the word always show
 *           together, so the state is never told by colour alone.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 10); STA-3735; WCAG 2.2 SC 1.4.1, 1.1.1.
 */
import type { ReactElement } from "react";

import { REQUIREMENT_STATUS_LOOK } from "#core/constants/requirement-status-look.constant";
import { REQUIREMENTS_KEYS } from "#core/constants/requirements-keys.constant";
import { Chip } from "#react/chip/chip";
import { useUiText } from "#react/hooks/use-ui-text";
import type { RequirementStatusChipProps } from "#react/requirement-status-chip/requirement-status-chip.props";

/** The catalogue keys of the Requirements Center words. */
const K = REQUIREMENTS_KEYS.ui.requirements;

/**
 * A requirement's state as a chip with an icon and a word.
 *
 * @example
 * <RequirementStatusChip status="waiting_on_store" />
 */
export function RequirementStatusChip({
  status,
  size = "sm",
  label,
  variant = "soft",
  ...rest
}: RequirementStatusChipProps): ReactElement {
  const t = useUiText();
  const look = REQUIREMENT_STATUS_LOOK[status];
  const word = label ?? t(K[`status_${status}`]);
  return (
    <Chip
      {...rest}
      // An image role gives the chip one accessible name, "Status: Done", read as a whole; the icon is decorative.
      role="img"
      aria-label={t(K.status_label, { status: word })}
      data-slot="requirement-status-chip"
      data-status={status}
      variant={variant}
      size={size}
      tone={look.tone}
      startIcon={look.icon}
    >
      {word}
    </Chip>
  );
}
