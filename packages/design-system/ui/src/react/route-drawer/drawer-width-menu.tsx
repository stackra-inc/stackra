/**
 * Stackra file contract:
 * Purpose: `DrawerWidthMenu`, the width menu in a drawer's head: an icon button named by the width now ("Drawer width:
 *          Standard") that opens a menu of the four widths, Narrow 400, Standard 640, Wide 960 and Full, with the
 *          current one checked; the W key opens it while the drawer is the top layer. A choice sets the width the way
 *          the resize edge does, remembered for the kind of drawer.
 * Boundary: internal to `react/route-drawer`; `ResourceDrawer` draws it when the layer's width can change. Built on the
 *           package's `Menu` (single selection) and `IconButton`; the key is registered in the drawer's own shortcut
 *           scope, so the typing guard and the single-key setting apply, and only the top layer hears it. A width
 *           dragged between steps checks none.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0508 (shortcuts, single-key setting); STA-3811 (the width menu and
 *          the W key); WCAG 2.2 SC 2.1.1, 2.1.4 and 4.1.2.
 */
import { useShortcutActions } from "@stackra/shortcuts/react";
import { useState, type ReactElement } from "react";

import { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import { DRAWER_PARTS_KEYS } from "#core/constants/drawer-parts-keys.constant";
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import { Menu } from "#react/menu/menu";

/** The menu's words. */
const K = DRAWER_PARTS_KEYS.ui.drawer_parts;

/** The width menu of a drawer at `width`. */
export function DrawerWidthMenu({
  width,
  onChange,
}: {
  /** The step the drawer is on, checked in the menu; none between steps. */
  readonly width: DrawerWidth | undefined;
  /** Sets the width the person chose. */
  readonly onChange: (width: DrawerWidth) => void;
}): ReactElement {
  const t = useUiText();
  const [isOpen, setIsOpen] = useState(false);
  useShortcutActions([
    { id: "overlay.width", label: t(K.width), shortcut: "w", run: () => setIsOpen(true) },
  ]);
  const items = DrawerWidth.map((step) => ({
    id: step,
    label: t(K[step]),
    ...(step === "full" ? {} : { description: t(K.pixels, { width: DRAWER_WIDTHS[step] }) }),
  }));
  return (
    <Menu
      sections={[{ id: "width", title: t(K.width), isTitleHidden: true, items }]}
      selectionMode="single"
      value={width === undefined ? [] : [width]}
      onChange={(chosen) => {
        const next = DrawerWidth.find((step) => chosen.includes(step));
        if (next !== undefined) onChange(next);
      }}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      placement="bottom"
      align="end"
    >
      <IconButton
        variant="ghost"
        size="sm"
        icon="chevrons-left-right"
        label={width === undefined ? t(K.width) : t(K.width_now, { width: t(K[width]) })}
        aria-keyshortcuts="W"
      />
    </Menu>
  );
}
