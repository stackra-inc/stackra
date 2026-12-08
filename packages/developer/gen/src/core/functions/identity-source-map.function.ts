/**
 * Stackra file contract:
 * Purpose: `identitySourceMap`, the inline source map comment a runtime-folder copy ends with: every line of the copy
 *          maps to the same line of the real source file, column 0, so a stack trace or a breakpoint in the copy can be
 *          carried back to the file the person edits (questionnaire section Z, check 2).
 * Boundary: pure; builds the comment text only. The copy keeps every line of its source in place (only import
 *           specifiers change, inside their line), which is what makes a line-for-line map exact for lines and close
 *           enough for columns. The base64 step uses `btoa` over UTF-8 bytes, available in Node and browsers.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269; Source Map Revision 3
 *                     (the `mappings` VLQ: `AAAA` is generated column 0, source 0, line 0, column 0; `AACA` moves the
 *                     source line one down).
 */

/** Base64 of a UTF-8 string, without `Buffer`, so the function stays isomorphic. */
function base64(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCodePoint(byte);
  return btoa(binary);
}

/**
 * The `//# sourceMappingURL=` comment of a copy whose lines equal its source's lines.
 *
 * @param lineCount - how many lines the copy has before the comment.
 * @param source - the real file, relative to the copy's own folder (`../../../../services/a/src/x.ts`).
 * @returns the comment line, without a trailing newline.
 * @example
 * identitySourceMap(2, "../x.ts"); // "//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2…"
 */
export function identitySourceMap(lineCount: number, source: string): string {
  // The first line maps to source line 0; each next line moves the source line down by one (VLQ `C` is +1).
  const lines = Array.from({ length: Math.max(lineCount, 1) }, (_, index) =>
    index === 0 ? "AAAA" : "AACA",
  );
  const map = { version: 3, sources: [source], names: [], mappings: lines.join(";") };
  return `//# sourceMappingURL=data:application/json;charset=utf-8;base64,${base64(JSON.stringify(map))}`;
}
