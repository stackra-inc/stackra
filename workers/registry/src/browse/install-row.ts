/**
 * Stackra file contract:
 * Purpose: `installRow`: the one-line install row of an item's card (STA-3826): the command in a `<code>` that scrolls
 *          sideways inside its own box, and an icon-only Copy button beside it (never on top of it), named by its
 *          `aria-label`. BROWSE_SCRIPT copies `data-copy` on click and shows the check glyph for 1.5 s.
 * Boundary: pure HTML; every value is escaped. `shown` is what the row displays (one line); `copied` is what the
 *           button copies, which may be longer (an MCP server's pretty-printed configuration). The command is always
 *           left to right, also on an Arabic page; the row itself follows the page, so the button sits at the row's
 *           end in both directions. Without the script the command stays selectable and keyboard-scrollable.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3774 (the item actions); STA-3826.
 */
import { escapeHtml } from "#src/browse/escape-html";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { COPY_ICON_SVG } from "#src/constants/copy-icon-svg.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/** What one install row shows and copies. */
interface InstallRowInput {
  /** The one line the row shows. */
  readonly shown: string;
  /** What Copy puts on the clipboard; `shown` when unset. */
  readonly copied?: string;
  /** The Copy button's accessible name, plain text (escaped here). */
  readonly label: string;
  readonly locale: BrowseLocale;
}

/**
 * One card's install row.
 *
 * @example
 * installRow({ shown: "pnpm add @stackra/core", label: "Copy the install command of @stackra/core", locale: "en" });
 * // <div class="install"><code dir="ltr" tabindex="0">pnpm add @stackra/core</code><button type="button" class="copy icon" …
 */
export function installRow(input: InstallRowInput): string {
  const done = BROWSE_MESSAGES[input.locale].copied;
  // `tabindex="0"` lets a keyboard reach the scrolling command (a scrollable region must be focusable).
  return `<div class="install"><code dir="ltr" tabindex="0">${escapeHtml(input.shown)}</code><button type="button" class="copy icon" data-copy="${escapeHtml(input.copied ?? input.shown)}" data-done="${escapeHtml(done)}" aria-label="${escapeHtml(input.label)}" title="${escapeHtml(input.label)}">${COPY_ICON_SVG}</button></div>`;
}
