/**
 * Stackra file contract:
 * Purpose: the web `TabHosts`: the group of places tabs move between (a workbench, a side panel, a dock). It names
 *          the hosts for every strip under it that names its own `host` (`EditorTabs`), so each tab's menu offers
 *          "Move to" the other hosts, and it carries a dragged tab from one host's strip to another's, where dropping
 *          it reports a `TabMove` with the place it was dropped.
 * Boundary: draws no element. The app owns which tabs each host holds and applies each move (`moveTab` from `.`);
 *           React Aria's drag and drop moves the tab between the strips, and a tab only ever moves between strips of
 *           one `TabHosts`, never in from another page. Web only, as the strips are: on a phone the app shows one zone
 *           at a time.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (React Aria on web); WCAG 2.2 SC 2.1.1 and 2.5.7 (the menu does
 *          what a drag does); STA-3811.
 */
import { type ReactElement, useMemo, useRef } from "react";

import type { TabHostsApi } from "#react/tab-hosts/tab-hosts-api.type";
import { TabHostsContext } from "#react/tab-hosts/tab-hosts-context";
import type { TabHostsProps } from "#react/tab-hosts/tab-hosts.props";

/** The hosts tabs move between, for the strips inside it. */
export function TabHosts({ hosts, onMove, children }: TabHostsProps): ReactElement {
  const drag = useRef<ReturnType<TabHostsApi["dragging"]>>(null);
  const api = useMemo<TabHostsApi>(
    () => ({
      hosts,
      onMove,
      dragging: () => drag.current,
      setDragging: (next) => {
        drag.current = next;
      },
    }),
    [hosts, onMove],
  );
  return <TabHostsContext value={api}>{children}</TabHostsContext>;
}
