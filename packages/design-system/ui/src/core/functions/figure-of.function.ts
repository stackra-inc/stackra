/**
 * Stackra file contract:
 * Purpose: `figureOf`, what a `Stat` in a `KpiGroup` band needs to know about the text of a figure to fit it: the text
 *          with a line break allowed between a currency and its amount, and the width of the whole text and of its
 *          longest unbreakable piece, in em.
 * Boundary: pure; only the one no-break space (U+00A0 or U+202F) between a currency code (three capitals) or symbol and
 *           an amount is made breakable, any other (`3 of 5`, `98,4 %`, a group separator) is left. The widths are an
 *           upper estimate for the figure font's (Geist's) tabular digits, no layout is read, so a figure sized by them
 *           is never wider than the room it was sized for only while Geist is loaded (a fallback font can be wider). An
 *           amount's own digits, separators and percent sign are never given a break. A value that is not a string gives
 *           the widths of an empty text, so a caller passing none still renders what it did.
 * Runtime: isomorphic
 * Governing contract: ADR 0307 (decision 15); STA-3065.
 */

/** Width of a digit in em; the figure font's tabular digits are 0.61em, so this is a little over. */
const DIGIT = 0.62;
/** Width of a decimal or group separator, of a colon and of a space in em. */
const SEPARATOR = 0.3;
/** Width of a percent sign in em. */
const PERCENT = 0.95;
/** Width of an upper-case letter in em. */
const UPPER = 0.72;
/** Width of any other character in em. */
const OTHER = 0.66;

/** A currency: three capitals (`AED`) or a symbol (`$`, `€`). */
const CURRENCY = "[A-Z]{3}|\\p{Sc}";
/** A currency, then a no-break space, then the amount: `AED 4,106,489.85`, `$ 12`. */
const BEFORE_AMOUNT = new RegExp(
  `(^|[^\\p{L}])(${CURRENCY})[\\u00A0\\u202F](?=[\\u200E\\u200F]?[\\p{Nd}+\\-\\u2212])`,
  "gu",
);
/** The amount, then a no-break space, then a currency: `12,50 €`, `4,106,489.85 AED`, `4,106,489.85 د.إ.`. */
const AFTER_AMOUNT = new RegExp(
  `(\\p{Nd})[\\u00A0\\u202F](?=\\p{Sc}|[A-Z]{3}(?![\\p{L}])|\\p{Script=Arabic}\\.\\p{Script=Arabic}\\.)`,
  "gu",
);

/** The width of one character in em. */
function widthOf(character: string): number {
  if (/\p{Nd}/u.test(character)) return DIGIT;
  // Written as escapes: the zero-width and bidi marks are invisible, so a literal class could not be read or reviewed.
  if (/[\u200B-\u200F\u2060\uFEFF]/u.test(character)) return 0;
  if (/[\s.,٫٬'’:·]/u.test(character)) return SEPARATOR;
  if (/[%٪‰]/u.test(character)) return PERCENT;
  if (/\p{Lu}/u.test(character)) return UPPER;
  return OTHER;
}

/** The width of a text in em. */
function textWidthOf(text: string): number {
  let width = 0;
  for (const character of text) width += widthOf(character);
  return width;
}

/** A width as em, at least 1 and rounded up to a hundredth (it goes into a style, so it is short and always a number). */
function emOf(width: number): number {
  return Math.max(1, Math.ceil(width * 100) / 100);
}

/**
 * A figure's text with the space between its currency and its amount made an ordinary one (Intl writes it as a no-break
 * space, which would keep `AED` and the amount on one line however narrow the tile), nothing else changed, and its
 * widths in em: `whole` is
 * the text on one line, `run` its widest piece between spaces, the least room the figure can be set in. Neither is
 * under 1, so a size worked out by dividing a width by them is always a number.
 */
export function figureOf(text: string | null | undefined): {
  readonly text: string;
  readonly whole: number;
  readonly run: number;
} {
  if (typeof text !== "string") return { text: "", whole: 1, run: 1 };
  const breakable = text.replace(BEFORE_AMOUNT, "$1$2 ").replace(AFTER_AMOUNT, "$1 ");
  const pieces = breakable.split(" ").filter((piece) => piece !== "");
  return {
    text: breakable,
    whole: emOf(textWidthOf(breakable.trim())),
    run: emOf(Math.max(0, ...pieces.map(textWidthOf))),
  };
}
