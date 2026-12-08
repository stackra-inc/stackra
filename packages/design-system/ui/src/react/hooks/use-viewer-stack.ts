/**
 * Stackra file contract:
 * Purpose: `useViewerStack(viewers, label)`, the ViewerStack's words the same on web and native: the avatars'
 *          accessible name, and the counts of the people viewing and, when any are, editing ("5 viewing · 1 editing").
 * Boundary: internal, in the shared React layer: the web and native ViewerStack import it by path. Words only; each
 *           runtime draws the avatars with its own AvatarGroup.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3); STA-3799.
 */
import type { RecordViewer } from "#contracts/types/record-viewer.type";
import { VIEWER_STACK_KEYS } from "#core/constants/viewer-stack-keys.constant";
import { isolateText } from "#core/functions/isolate-text.function";
import type { ViewerStackWords } from "#react/hooks/viewer-stack-words.type";
import { useUiText } from "#react/hooks/use-ui-text";

/** The ViewerStack's words. */
const K = VIEWER_STACK_KEYS.ui.viewer_stack;

/**
 * Words a ViewerStack.
 * @example
 * const { label, counts } = useViewerStack(viewers, undefined); // "Also viewing", "5 viewing · 1 editing"
 */
export function useViewerStack(
  viewers: readonly RecordViewer[],
  label: string | undefined,
): ViewerStackWords {
  const t = useUiText();
  const editing = viewers.filter((viewer) => viewer.isEditing === true).length;
  // Each count is isolated, so the two keep their order around the dot in a right-to-left line.
  const counts = [
    t(K.viewing, { count: viewers.length }),
    editing > 0 ? t(K.editing, { count: editing }) : "",
  ]
    .filter(Boolean)
    .map((part) => isolateText(part))
    .join(" · ");
  return { label: label ?? t(K.label), counts };
}
