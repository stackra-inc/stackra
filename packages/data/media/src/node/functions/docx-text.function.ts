/**
 * Stackra file contract:
 * Purpose: `docxText`, the body text of a DOCX file in reading order: paragraphs on their own lines, tabs and breaks
 *          kept, XML entities decoded.
 * Boundary: pure and in process (fflate unzip, no network). Reads `word/document.xml` only: headers, footers,
 *           footnotes and comments are not read, and deleted text of tracked changes (`w:delText`) is left out. Word
 *           stores right-to-left text in logical order, so Arabic comes out as written. A zip bomb is refused before
 *           anything is inflated (STA-3979 F7): the archive's size, its entry count and the declared inflated size of
 *           the body are held to `DocxLimits` (`DOCX_LIMITS` by default) from the central directory, and fflate sizes
 *           its output buffer by that declared size, so a header that lies low truncates the text and never grows
 *           memory. No other entry is inflated.
 * Runtime: node
 * Governing contract: ADR 0234; R3-SO-13 (DOCX extraction in region); STA-789; STA-3979.
 */
import { strFromU8, unzipSync } from "fflate";

import { DOCX_LIMITS } from "#node/constants/docx-limits.constant";
import type { DocxLimits } from "#node/types/docx-limits.type";

/** The part of a DOCX that holds the body. */
const BODY = "word/document.xml";

/** A run's text, a run tab, a line break and a paragraph end; a tab stop (`<w:tab w:val=…/>`) is not a run tab. */
const TOKEN = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:(?:br|cr)\b[^>]*\/>|<\/w:p>/g;

/** The five named XML entities. */
const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** `text` with its XML character and entity references decoded. */
function decodeXml(text: string): string {
  return text.replaceAll(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (reference, name: string) => {
    if (name.startsWith("#x") || name.startsWith("#X"))
      return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    if (name.startsWith("#")) return String.fromCodePoint(Number.parseInt(name.slice(1), 10));
    return ENTITIES[name] ?? reference;
  });
}

/**
 * The body text of a DOCX.
 *
 * @example
 * docxText(bytes); // "العقد\nThe contract"
 * @throws RangeError when `bytes` is not a ZIP holding `word/document.xml`, or the archive passes `limits`.
 */
export function docxText(bytes: Uint8Array, limits: DocxLimits = DOCX_LIMITS): string {
  if (bytes.byteLength > limits.maxBytes)
    throw new RangeError(
      `The DOCX is too large: ${bytes.byteLength} bytes, the most read is ${limits.maxBytes}`,
    );
  let xml: Uint8Array | undefined;
  let entries = 0;
  // Set inside the filter below, so the type is widened here: the checker would otherwise narrow it to `undefined`.
  let refusal = undefined as RangeError | undefined;
  try {
    xml = unzipSync(bytes, {
      // The filter runs for every central-directory entry before any inflation: it counts them and refuses a body
      // whose declared inflated size is over the ceiling, so the output buffer is never allocated.
      filter: (file) => {
        entries += 1;
        if (entries > limits.maxEntries)
          refusal ??= new RangeError(
            `The DOCX lists more than ${limits.maxEntries} entries, the most read`,
          );
        if (file.name !== BODY || refusal !== undefined) return false;
        if (file.originalSize > limits.maxBodyBytes)
          refusal = new RangeError(
            `The DOCX body inflates to ${file.originalSize} bytes, the most read is ${limits.maxBodyBytes}`,
          );
        return refusal === undefined;
      },
    })[BODY];
  } catch (error) {
    throw new RangeError("Not a DOCX file: it is not a readable ZIP archive", { cause: error });
  }
  if (refusal !== undefined) throw refusal;
  if (xml === undefined) throw new RangeError(`Not a DOCX file: it has no ${BODY}`);
  let text = "";
  for (const match of strFromU8(xml).matchAll(TOKEN))
    text += match[1] ?? (match[0] === "<w:tab/>" ? "\t" : "\n");
  return decodeXml(text).trim();
}
