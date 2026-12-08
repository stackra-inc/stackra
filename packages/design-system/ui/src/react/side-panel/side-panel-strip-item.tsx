/**
 * Stackra file contract:
 * Purpose: the web `SidePanel.StripItem`: one of the panel's tabs in its folded strip, an icon button with the tab's
 *          count on the icon's top-end corner and its name in a tooltip. A press shows that tab (`onPress`) and opens the
 *          panel, so it comes back in one press; that counts as the person's choice.
 * Boundary: the house IconButton in the house Tooltip, with the house Badge for the count; its spoken name is the label
 *           with the count. It reports `aria-expanded="false"` and names the panel it opens with `aria-controls`. The
 *           tooltip opens towards the page, on the logical start side, so it follows right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0305; ADR 0060 (right-to-left); WCAG 2.2 SC 1.4.1, 2.5.8 and 4.1.2; STA-3811 (the folded
 *          strip).
 */
import type { ReactElement } from "react";

import { Badge } from "#react/badge/badge";
import { IconButton } from "#react/icon-button/icon-button";
import type { SidePanelStripItemProps } from "#react/side-panel/side-panel-strip-item.props";
import { useSidePanel } from "#react/side-panel/use-side-panel";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import { Tooltip } from "#react/tooltip/tooltip";

/** One tab of the folded strip. */
export function SidePanelStripItem({
  label,
  icon,
  badge,
  onPress,
}: SidePanelStripItemProps): ReactElement {
  const { setState, panelId } = useSidePanel();
  // A zero or an empty string is no count.
  const count = badge === 0 || badge === "" ? undefined : badge;
  return (
    <Tooltip content={label} placement="start">
      <IconButton
        variant="ghost"
        size="sm"
        label={count === undefined ? label : `${label} (${count})`}
        aria-controls={panelId}
        aria-expanded={false}
        icon={
          <Badge.Anchor>
            <SlotIcon icon={icon} />
            {count === undefined ? null : (
              <Badge tone="accent" size="sm">
                {count}
              </Badge>
            )}
          </Badge.Anchor>
        }
        onPress={() => {
          onPress?.();
          setState("open");
        }}
      />
    </Tooltip>
  );
}
