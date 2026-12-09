/**
 * Stackra file contract:
 * Purpose: `summaryOf`: the short line on an item's card (STA-3826): the package's own `stackra.summary` when it
 *          declares one, else the first sentence of its package.json description, else null. The page CSS clamps it
 *          to three lines; the full description stays on the package page.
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
 * The card summary of an item: `stackra.summary` wins, else the description's first sentence.
 *
 * @param item - the item's description and its `stackra` manifest field.
 * @example
 * summaryOf({ description: "Jobs. Retries too.", stackra: { kind: "package" } }); // "Jobs."
 * summaryOf({ description: "Jobs.", stackra: { kind: "package", summary: "Queues." } }); // "Queues."
 */
export function summaryOf(item: {
  readonly description: string | null;
  readonly stackra: Readonly<Record<string, unknown>>;
}): string | null {
  const own = item.stackra.summary;
  if (typeof own === "string" && collapsed(own) !== "") return clamped(collapsed(own));
  if (item.description === null) return null;
  const text = collapsed(item.description);
  return text === "" ? null : clamped(firstSentence(text));
}
