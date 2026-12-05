/**
 * Stackra file contract:
 * Purpose: `hasPermissionStatic(source, name)`, whether a permissions class's source declares the static `name`: the
 *          code is read token by token with its comments and string literals removed (a commented-out static does not
 *          count), and a static counts with or without `readonly` and with or without a type annotation
 *          (`static readonly create: Risk = Permission.L2`).
 * Boundary: pure; a lexical read of one class file, not a type-check. This package keeps no compiler dependency, so
 *           it reads tokens rather than a syntax tree; gen still checks the permission itself (`permission_unknown`).
 * Runtime: node
 * Governing contract: STA-3294 question 7 (review L5).
 */

/** A comment or a string literal (single, double or template quotes), each with its escapes. */
const NOISE =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;

/**
 * Tells whether `source` declares the static `name`.
 *
 * @param source - the permissions file's text.
 * @param name - the static's name, a snake_case verb or `read`.
 * @example
 * hasPermissionStatic("class A extends Permissions { static readonly read = Permission.L0; }", "read"); // true
 */
export function hasPermissionStatic(source: string, name: string): boolean {
  const code = source.replaceAll(NOISE, (match) => (match.startsWith("/") ? " " : '""'));
  return new RegExp(`\\bstatic\\s+(?:readonly\\s+)?${name}\\s*(?::[^=;]*)?=`).test(code);
}
