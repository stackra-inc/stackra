/**
 * Stackra file contract:
 * Purpose: `ogCardTree`, the layout of one Open Graph card as the element tree the layout engine reads: the site's
 *          accent colour as the background, the logo and site name (or the site's wordmark) on top, the section in
 *          a quieter line above the title, the title in bold below, and on a card with a picture (a product) the
 *          picture beside the text. Right-to-left sites mirror the rows and set the Arabic face first.
 * Boundary: internal and pure: plain `{ type, props }` objects, no React. Tenant input is checked here: a colour that
 *           is not `#RRGGBB(AA)` hex falls back to the default, a picture that is not `https:` is left out, and a title
 *           longer than 200 characters is cut with an ellipsis, a section longer than 80. Text is set as text, never
 *           parsed as markup; the wordmark and logo are SVG markup the caller owns, embedded as data URLs.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 7); ADR 0302 (colour roles).
 */
import type { OgCard } from "#contracts/types/og-card.type";

/** One node of the card's element tree. */
type OgNode = { type: string; props: Record<string, unknown> };

/** A colour the layout engine reads. */
const HEX = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** The background and text colours when the site sets none. */
const DEFAULT_COLOURS = Object.freeze({ background: "#111827", text: "#FFFFFF" });

/** The longest title a card shows. */
const MAX_TITLE = 200;

/** The longest section line a card shows. */
const MAX_SECTION = 80;

/** The height the wordmark is drawn at, and the widest it may grow to keep the margin. */
const WORDMARK_HEIGHT = 56;
const MAX_WORDMARK_WIDTH = 560;

/** The families of the fetched default faces (`OG_FONTS`). */
const DEFAULT_TYPEFACE = Object.freeze({ latin: "Inter", arabic: "Noto Sans Arabic" });

/** A character of a right-to-left script (Hebrew, Arabic, Syriac, Thaana, N'Ko and their presentation forms). */
const RTL_CHARACTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/**
 * `text` as the items of a right-to-left row, in reading order: each word with a right-to-left character on its own,
 * and each stretch of other words kept together.
 */
function runsOf(text: string): string[] {
  const runs: string[] = [];
  let latin: string[] = [];
  for (const word of text.split(/\s+/).filter((part) => part !== "")) {
    if (RTL_CHARACTER.test(word)) {
      if (latin.length > 0) runs.push(latin.join(" "));
      latin = [];
      runs.push(word);
    } else latin.push(word);
  }
  if (latin.length > 0) runs.push(latin.join(" "));
  return runs;
}

/** `text` cut to `max` characters with an ellipsis. */
const cut = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** The width over height of an SVG, from its `viewBox` (or `width`/`height`); 4 for a wordmark that says neither. */
function aspectOf(svg: string): number {
  const box = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/.exec(
    svg,
  );
  const width = Number(box?.[1] ?? /\swidth\s*=\s*["']([\d.]+)/.exec(svg)?.[1]);
  const height = Number(box?.[2] ?? /\sheight\s*=\s*["']([\d.]+)/.exec(svg)?.[1]);
  return width > 0 && height > 0 ? width / height : 4;
}

/** The site's colour for `role`, or `fallback`. */
function colour(card: OgCard, role: string, fallback: string): string {
  const hex = card.brand[role]?.hexLight;
  return hex !== undefined && HEX.test(hex) ? hex : fallback;
}

/** SVG markup as a base64 data URL. */
function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

/** An element. */
function node(
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  extra?: object,
): OgNode {
  return { type, props: { style, ...(children === undefined ? {} : { children }), ...extra } };
}

/**
 * The element tree of `card`.
 *
 * @example
 * await satori(ogCardTree(card), { width: card.width, height: card.height, fonts });
 */
export function ogCardTree(card: OgCard): OgNode {
  const rtl = card.dir === "rtl";
  const row = rtl ? "row-reverse" : "row";
  const align = rtl ? "right" : "left";
  const title = cut(card.title, MAX_TITLE);
  const section =
    card.section === undefined || card.section === "" ? undefined : cut(card.section, MAX_SECTION);
  const typeface = card.typeface ?? DEFAULT_TYPEFACE;
  const picture =
    card.image !== undefined && card.image.startsWith("https://") ? card.image : undefined;
  const pad = Math.round(Math.min(card.width, card.height) * 0.1);

  // The wordmark, when the site has one, stands alone: it already spells the site's name.
  const wordmarkWidth =
    card.wordmark === undefined || card.wordmark === ""
      ? 0
      : Math.min(MAX_WORDMARK_WIDTH, Math.round(WORDMARK_HEIGHT * aspectOf(card.wordmark)));
  const header = node(
    "div",
    { display: "flex", flexDirection: row, alignItems: "center", gap: 24 },
    card.wordmark !== undefined && card.wordmark !== ""
      ? [
          node(
            "img",
            { width: wordmarkWidth, height: WORDMARK_HEIGHT, objectFit: "contain" },
            undefined,
            { src: svgDataUrl(card.wordmark), width: wordmarkWidth, height: WORDMARK_HEIGHT },
          ),
        ]
      : [
          ...(card.logo === ""
            ? []
            : [
                node("img", { width: 64, height: 64, objectFit: "contain" }, undefined, {
                  src: svgDataUrl(card.logo),
                  width: 64,
                  height: 64,
                }),
              ]),
          node("div", { fontSize: 36, fontWeight: 400 }, card.siteName),
        ],
  );
  // Right-to-left text is laid out run by run: the layout engine shapes each Arabic word but places words left to
  // right, so an RTL line is a wrapping row that runs from the right. Each Arabic word is its own item; consecutive
  // left-to-right words ("The framework", "API v2") stay one item in their own order. Nothing is reversed in a string.
  // Found on the Stackra docs' Arabic cards (STA-3788).
  const line = (content: string, style: Record<string, unknown>): OgNode =>
    rtl
      ? node(
          "div",
          {
            ...style,
            display: "flex",
            flexDirection: "row-reverse",
            flexWrap: "wrap",
            columnGap: Math.round(Number(style["fontSize"]) * 0.28),
          },
          runsOf(content).map((run) => node("div", { display: "block" }, run)),
        )
      : node("div", { ...style, display: "block", textAlign: align }, content);
  const headline = line(title, {
    fontSize: title.length > 60 ? 52 : 64,
    fontWeight: 700,
    lineClamp: 3,
  });
  // The section sits just above the title, quieter (lighter weight, lower opacity), so the title stays the headline.
  const body = node(
    "div",
    {
      display: "flex",
      flexDirection: "column",
      gap: 20,
      alignItems: rtl ? "flex-end" : "flex-start",
    },
    [
      ...(section === undefined
        ? []
        : [line(section, { fontSize: 30, fontWeight: 400, opacity: 0.72 })]),
      headline,
    ],
  );
  const text = node(
    "div",
    { display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, gap: 32 },
    [header, body],
  );
  const side = Math.round(card.height - pad * 2);
  const children = picture
    ? [
        text,
        node(
          "img",
          { width: side, height: side, objectFit: "cover", borderRadius: 24 },
          undefined,
          {
            src: picture,
            width: side,
            height: side,
          },
        ),
      ]
    : [text];

  return node(
    "div",
    {
      display: "flex",
      flexDirection: row,
      gap: 48,
      width: "100%",
      height: "100%",
      padding: pad,
      backgroundColor: colour(card, "accent", DEFAULT_COLOURS.background),
      color: colour(card, "accent-foreground", DEFAULT_COLOURS.text),
      fontFamily: rtl
        ? `${typeface.arabic}, ${typeface.latin}`
        : `${typeface.latin}, ${typeface.arabic}`,
    },
    children,
  );
}
