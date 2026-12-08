/**
 * Stackra file contract:
 * Purpose: `DrawerLayerStrip`, the 28 px strip a layer under the top drawer shows on its exposed edge: a button that
 *          names the layer along that edge (its title, running vertically, read from the layer's accessible name) and,
 *          pressed, goes back to it, closing the layers over it (asking first in one that holds unsaved edits).
 * Boundary: internal to `react/route-drawer`; `OverlayDrawer` draws it on a covered side drawer. It is a React Aria top
 *           layer (`data-react-aria-top-layer`), so it stays live and in the accessibility tree while the layer above
 *           makes the rest inert, and a press on it is not a press outside the top layer. The keyboard path back is
 *           Back, Escape or ⌘[ on the top layer. The arrow and the text mirror in right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0317 (2026-10-28 amendment, stacked overlays); ADR 0060 (right-to-left); STA-3811 (the strips
 *          of the layers below); WCAG 2.2 SC 2.5.3 and 4.1.2.
 */
import { useCallback, useState, type ReactElement } from "react";

import { DRAWER_PARTS_KEYS } from "#core/constants/drawer-parts-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { Icon } from "#react/icon/icon";

/** The strip's words. */
const K = DRAWER_PARTS_KEYS.ui.drawer_parts;

/** The accessible name of the dialog around `element`: its label, or the text of what labels it. */
const dialogNameOf = (element: Element): string => {
  const dialog = element.closest('[role="dialog"]');
  if (dialog === null) return "";
  const label = dialog.getAttribute("aria-label");
  if (label) return label;
  return (dialog.getAttribute("aria-labelledby") ?? "")
    .split(" ")
    .map((id) => element.ownerDocument.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim();
};

/** The strip of a covered drawer, over its exposed start edge. */
export function DrawerLayerStrip({ onPress }: { readonly onPress: () => void }): ReactElement {
  const t = useUiText();
  const [name, setName] = useState("");
  // The layer's name is its dialog's, read once the strip is in place: the title may be any element.
  const read = useCallback((element: HTMLButtonElement | null) => {
    if (element !== null) setName(dialogNameOf(element));
  }, []);
  return (
    <button
      ref={read}
      type="button"
      data-react-aria-top-layer=""
      data-slot="route-drawer-strip"
      aria-label={t(K.back_to, { title: name })}
      className="absolute inset-y-0 start-0 z-(--z-sticky) flex w-7 cursor-(--cursor-interactive) flex-col items-center gap-2 border-e border-separator bg-overlay py-3 text-xs font-semibold text-foreground outline-none hover:bg-default focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:-outline-offset-2 focus-visible:outline-focus"
      onClick={onPress}
    >
      <Icon name="chevron-left" size="sm" />
      <span
        aria-hidden
        className="max-h-[calc(100%-3rem)] overflow-hidden text-ellipsis whitespace-nowrap [writing-mode:vertical-rl] rotate-180 rtl:rotate-0"
      >
        {name}
      </span>
    </button>
  );
}
