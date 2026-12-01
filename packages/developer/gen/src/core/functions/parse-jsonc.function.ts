/**
 * Stackra file contract:
 * Purpose: `parseJsonc(text)`, a JSONC document (a `tsconfig.json`) as data: `//` and `/* *\/` comments outside strings
 *          and trailing commas before `}` or `]` are dropped, then the rest is parsed as JSON, so a commented-out entry
 *          never counts as set.
 * Boundary: pure; reads only the text given. An unterminated block comment or invalid JSON throws.
 * Runtime: isomorphic
 * Governing contract: the JSON vs JSONC rule (STA-299); STA-2934 (the `~encore/*` tsconfig path).
 */

/**
 * The value of a JSONC document.
 *
 * @param text - JSONC source.
 * @throws SyntaxError when the text is not JSONC; Error when a block comment never closes.
 * @example
 * parseJsonc('{ "a": 1, // note\n }'); // { a: 1 }
 */
export function parseJsonc(text: string): unknown {
  let out = "";
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      const start = index;
      for (index += 1; index < text.length && text[index] !== '"'; index += 1)
        if (text[index] === "\\") index += 1;
      out += text.slice(start, index + 1);
    } else if (char === "/" && text[index + 1] === "/") {
      while (index < text.length && text[index] !== "\n") index += 1;
      out += "\n";
    } else if (char === "/" && text[index + 1] === "*") {
      const end = text.indexOf("*/", index + 2);
      if (end === -1) throw new Error("unterminated /* comment");
      index = end + 1;
      out += " ";
    } else if (char === ",") {
      // a trailing comma: only whitespace or comments before the closing bracket
      const rest = text.slice(index + 1).replace(/^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/, "");
      if (!rest.startsWith("}") && !rest.startsWith("]")) out += char;
    } else out += char;
  }
  return JSON.parse(out) as unknown;
}
