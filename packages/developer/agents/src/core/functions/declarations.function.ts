/**
 * Stackra file contract:
 * Purpose: `declarations(text)`, the functions a source text declares (JavaScript and TypeScript `function`, Python
 *          `def`, Go `func`), each as its normalised signature: name, parameters and the return written after them.
 * Boundary: pure; functions only (classes, types, consts and methods are not read); comments are ignored and
 *           whitespace or a trailing comma never changes a signature.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-30, AC-33); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** A function declaration's head up to its name and opening parenthesis. */
const HEAD =
  /^[ \t]*(?:export[ \t]+(?:default[ \t]+)?)?(?:declare[ \t]+)?(?:async[ \t]+)?(?:function\*?|def|func(?:[ \t]*\([^)\n]*\))?)[ \t]+([A-Za-z_$][\w$]*)[ \t]*(?:<[^(\n]*>)?[ \t]*\(/gm;

/** Text without `/* … *\/` blocks and `//` or `#` comment lines. */
const uncomment = (text: string): string =>
  text.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/^[ \t]*(?:\/\/|#).*$/gm, "");

/** A signature without whitespace and trailing commas. */
const norm = (s: string): string => s.replaceAll(/\s+/g, "").replaceAll(/,(?=[)\]}>])/g, "");

/**
 * The declared functions.
 *
 * @param text - source text, or an interface block of a design.
 * @returns name → signature, the first declaration of each name.
 * @example
 * declarations("export function a(x: number): string {").get("a"); // "a(x:number):string"
 */
export function declarations(text: string): Map<string, string> {
  const src = uncomment(text);
  const out = new Map<string, string>();
  for (const m of src.matchAll(HEAD)) {
    const name = m[1] ?? "";
    const open = (m.index ?? 0) + m[0].length - 1;
    let depth = 0;
    let close = open;
    for (; close < src.length; close++) {
      if (src[close] === "(") depth++;
      else if (src[close] === ")" && --depth === 0) break;
    }
    // The return: the rest of the closing line, less the body opener (`{`, `{}`, `;` or Python's `:`).
    const rest = (src.slice(close + 1).split("\n")[0] ?? "")
      .replace(/\s*(?:\{\s*\}?|;|:)\s*$/, "")
      .trim();
    if (!out.has(name)) out.set(name, norm(`${name}${src.slice(open, close + 1)}${rest}`));
  }
  return out;
}
