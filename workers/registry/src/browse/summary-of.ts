/**
 * Stackra file contract:
 * Purpose: `summaryOf`: the short line on an item's card (STA-3826): the first sentence of the package.json
 *          `description`, written for people; only when there is no description, the package's `stackra.summary`;
 *          else null. The page CSS clamps it to three lines; the full description stays on the package page.
 *          `stackra.summary` is agent-facing text (when to use the package, read by MCP and agents), so the owner's
 *          ruling of 9 Dec 2026 puts it second on the cards; it is never changed here.
 * Boundary: pure; plain text out (callers escape it). Whitespace is collapsed, and a text longer than `MAX_SUMMARY`
 *           characters is cut at a word boundary with an ellipsis, so no card carries a 20-line description in its
 *           HTML. A sentence ends at `.`, `!`, `?` or the Arabic `؟` followed by a space or the end, never inside a
 *           common abbreviation (`e.g.`, `i.e.`, `etc.`, `vs.`) or a version number (`v1.2`).
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11: the `stackra` field); STA-3826.
 */

/** The most characters a card's summary carries; three lines of a card hold about 150. */
const MAX_SUMMARY = 180;

/** Words whose trailing dot does not end a sentence. */
const ABBREVIATIONS = new Set(["e.g", "i.e", "etc", "vs", "approx", "incl", "no", "cf"]);

/** A sentence end: a stop mark followed by whitespace or the end of the text. */
const STOP = /[.!?؟](?=\s|$)/g;

/** Text with every run of whitespace (newlines too) collapsed to one space, trimmed. */
const collapsed = (text: string): string => text.replaceAll(/\s+/g, " ").trim();

/** The first sentence of a text, its stop mark kept; the whole text when no sentence ends inside it. */
const firstSentence = (text: string): string => {
  for (const match of text.matchAll(STOP)) {
    const end = match.index;
    // The word before the dot: an abbreviation or a single letter (an initial) does not end the sentence.
    const word = /(\S+)$/.exec(text.slice(0, end))?.[1]?.toLowerCase() ?? "";
    if (match[0] === "." && (ABBREVIATIONS.has(word) || /^[a-z]$/.test(word))) continue;
    return text.slice(0, end + 1);
  }
  return text;
};

/** A text cut to `MAX_SUMMARY` characters at the last space before it, with an ellipsis. */
const clamped = (text: string): string => {
  if (text.length <= MAX_SUMMARY) return text;
  const cut = text.slice(0, MAX_SUMMARY);
  const space = cut.lastIndexOf(" ");
  return `${(space > MAX_SUMMARY / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, "")}…`;
};

/**
 * The card summary of an item: the description's first sentence, else `stackra.summary`.
 *
 * @param item - the item's description and its `stackra` manifest field.
 * @example
 * summaryOf({ description: "Jobs. Retries too.", stackra: { kind: "package", summary: "Use when…" } }); // "Jobs."
 * summaryOf({ description: null, stackra: { kind: "package", summary: "Queues." } }); // "Queues."
 */
export function summaryOf(item: {
  readonly description: string | null;
  readonly stackra: Readonly<Record<string, unknown>>;
}): string | null {
  // People first: the description, cut to its first sentence.
  const text = item.description === null ? "" : collapsed(item.description);
  if (text !== "") return clamped(firstSentence(text));
  // No description: the agent-facing summary, used whole up to the limit.
  const own = item.stackra.summary;
  return typeof own === "string" && collapsed(own) !== "" ? clamped(collapsed(own)) : null;
}
