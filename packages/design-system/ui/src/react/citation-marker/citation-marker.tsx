/**
 * Stackra file contract:
 * Purpose: the web `CitationMarker`: a source's number raised after a fact line, a link that opens the source in a new
 *          tab, a button the host handles, or plain text, each named "Source <n>" (and the title when known).
 * Boundary: inline (`<sup>`), so it follows the line's direction. Its name reads the number and the title, so a screen
 *           reader hears more than a digit (WCAG 2.2 SC 2.4.4); a link opens with `noopener noreferrer`, and only an
 *           `https:` URL or an app path becomes one (`isSafeHref`): `javascript:`, `data:` or `//host` draw plain
 *           text. The number matches the source's place in the answer's `Sources` list (STA-3053).
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 44); STA-3053; WCAG 2.2 SC 2.4.4, 4.1.2.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { AI_KIT_KEYS } from "#core/constants/ai-kit-keys.constant";
import { isSafeHref } from "#core/functions/is-safe-href.function";
import type { CitationMarkerProps } from "#react/citation-marker/citation-marker.props";
import { useUiText } from "#react/hooks/use-ui-text";

/** K: the citation marker's words. */
const K = AI_KIT_KEYS.ui.citation_marker;

/** The number's look, shared by the link, the button and the text. */
const MARK =
  "inline-flex min-w-4 items-center justify-center rounded-[var(--radius-full)] bg-default px-1 text-[0.7em] leading-4 " +
  "text-muted no-underline outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** A source's number after a fact line. */
export function CitationMarker({
  index,
  title,
  href,
  onPress,
  className,
}: CitationMarkerProps): ReactElement {
  const t = useUiText();
  const name = title === undefined ? t(K.label, { index }) : t(K.label_titled, { index, title });
  const number = String(index);
  let mark: ReactElement;
  // A link only when it is safe (https, or a path on the app's own origin); anything else draws as plain text.
  if (href !== undefined && isSafeHref(href))
    mark = (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name} className={MARK}>
        {number}
      </a>
    );
  else if (onPress !== undefined)
    mark = (
      <button
        type="button"
        aria-label={name}
        onClick={onPress}
        className={cn(MARK, "cursor-pointer") ?? ""}
      >
        {number}
      </button>
    );
  else
    mark = (
      <span role="img" aria-label={name} className={MARK}>
        {number}
      </span>
    );
  return (
    <sup data-slot="citation-marker" data-index={index} className={cn("ms-0.5", className) ?? ""}>
      {mark}
    </sup>
  );
}
