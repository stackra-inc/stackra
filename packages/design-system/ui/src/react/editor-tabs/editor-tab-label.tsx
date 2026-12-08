/**
 * Stackra file contract:
 * Purpose: the inside of one `EditorTabs` tab on the web: its icon, its label (one line in its own direction, ending in
 *          an ellipsis past the tab's 260 px, the whole text on hover) and the unsaved dot, as the part of the tab a
 *          pointer drags (React Aria's `useDrag`).
 * Boundary: drawing and the drag source only; not exported from `./react`. The drag has no keyboard start of its own
 *           (`hasDragButton`), so Enter and a screen reader's click stay the tab's, which select it; the keyboard moves
 *           a tab with Alt and the arrows, or with its menu, instead. The dot is hidden from assistive technology: the
 *           tab's spoken name says "unsaved changes".
 * Runtime: browser
 * Governing contract: ADR 0165 (React Aria on web); WCAG 2.2 SC 1.4.1 (the dot is a shape, not a colour) and 2.5.7;
 *          STA-3811.
 */
import type { ReactElement } from "react";
import { useDrag } from "react-aria-components";

import type { EditorTabItem } from "#contracts/types/editor-tab-item.type";
import { SlotIcon } from "#react/slot-icon/slot-icon";

/** The props of one tab's inside. */
interface EditorTabLabelProps {
  /** The tab it draws. */
  readonly item: EditorTabItem;
  /** True when a close button sits over the tab's end, which the label leaves room for. */
  readonly hasClose: boolean;
  /** True while the tab can go somewhere: another place in its strip, or another host. */
  readonly isDraggable: boolean;
  /** Called when a drag of the tab starts. */
  readonly onDragStart: () => void;
  /** Called when the drag ends, dropped or not. */
  readonly onDragEnd: () => void;
}

/** The icon, label and unsaved dot of one tab, dragged by the pointer. */
export function EditorTabLabel({
  item,
  hasClose,
  isDraggable,
  onDragStart,
  onDragEnd,
}: EditorTabLabelProps): ReactElement {
  const { dragProps, isDragging } = useDrag({
    hasDragButton: true,
    isDisabled: !isDraggable,
    getItems: () => [{ "text/plain": item.label }],
    getAllowedDropOperations: () => ["move"],
    onDragStart,
    onDragEnd,
  });
  return (
    <span
      {...dragProps}
      data-slot="editor-tab-label"
      data-dragging={isDragging || undefined}
      className={`flex min-w-0 flex-1 items-center gap-2 ps-3 data-[dragging]:opacity-(--opacity-subtle) ${hasClose ? "pe-10" : "pe-3"}`}
    >
      {item.icon === undefined ? null : (
        <span aria-hidden className="flex shrink-0 [&_svg]:size-4">
          <SlotIcon icon={item.icon} />
        </span>
      )}
      <span dir="auto" title={item.label} className="min-w-0 truncate">
        {item.label}
      </span>
      {item.isUnsaved ? (
        <span
          aria-hidden
          data-slot="editor-tab-unsaved"
          className="size-2 shrink-0 rounded-[var(--radius-pill)] bg-current"
        />
      ) : null}
    </span>
  );
}
