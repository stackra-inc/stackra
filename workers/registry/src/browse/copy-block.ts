/**
 * Stackra file contract:
 * Purpose: `copyBlock`: a copy-able command or snippet: the text in a `<pre>` and a Copy button the page script wires
 *          to the clipboard (BROWSE_SCRIPT, `button[data-copy]`).
 * Boundary: pure HTML; escapes the text. Without the script the text stays selectable, and the button does nothing.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3774.
 */
import { escapeHtml } from "#src/browse/escape-html";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";

/**
 * A command or snippet with a Copy button.
 *
 * @example
 * copyBlock("pnpm add @stackra/core", "en"); // <div class="copyable"><pre><code>pnpm add @stackra/core</code></pre>…
 */
export function copyBlock(text: string, locale: BrowseLocale): string {
  const messages = BROWSE_MESSAGES[locale];
  return `<div class="copyable"><pre><code>${escapeHtml(text)}</code></pre><button type="button" class="copy" data-copy="${escapeHtml(text)}" data-done="${escapeHtml(messages.copied)}">${escapeHtml(messages.copy)}</button></div>`;
}
