/**
 * Stackra file contract:
 * Purpose: the web `NoSourceMarker`: a small "No source" mark after a fact line that cites none, with the line that
 *          tells the reader to check it read beside it for a screen reader.
 * Boundary: inline; the warning is a word, never colour alone (WCAG 2.2 SC 1.4.1). The description is visually hidden
 *           but read, so the mark stays small on screen and complete for a screen reader. Both words default to the
 *           catalogue's and keep their own direction.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21 and 44); STA-3053; WCAG 2.2 SC 1.3.1, 1.4.1.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import type { NoSourceMarkerProps } from "#react/no-source-marker/no-source-marker.props";
import { VisuallyHidden } from "#react/visually-hidden/visually-hidden";

/** K: the no-source marker's words. */
const K = AI_KIT_KEYS.ui.no_source_marker;

/** The mark of a line that cites no source. */
export function NoSourceMarker({
  label,
  description,
  className,
}: NoSourceMarkerProps): ReactElement {
  const t = useUiText();
  return (
    <span
      data-slot="no-source-marker"
      className={
        cn(
          "ms-1 inline-flex items-center rounded-[var(--radius-full)] border border-warning px-1.5 text-[0.75em] text-warning",
          className,
        ) ?? ""
      }
    >
      <span dir="auto">{label ?? t(K.label)}</span>
      <VisuallyHidden>
        <span dir="auto">{description ?? t(K.description)}</span>
      </VisuallyHidden>
    </span>
  );
}
