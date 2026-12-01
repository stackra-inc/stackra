/**
 * Stackra file contract:
 * Purpose: `designLacks(part)`, what a design part lacks of a folder tree (a ```text block) and interface
 *          declarations (a fenced block in a programming language) (FR-27).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { NOT_CODE_LANGUAGES } from "#core/constants/not-code-languages.constant";
import { TREE_LANGUAGES } from "#core/constants/tree-languages.constant";
import { fences } from "#core/functions/fences.function";

/**
 * The missing parts, as the messages say them.
 *
 * @param part - a component's or a small design's text.
 * @example
 * designLacks("```text\na.ts\n```\n```ts\nfunction a(): void;\n```"); // []
 */
export function designLacks(part: string): string[] {
  const { langs } = fences(part);
  return [
    ...(langs.some((l) => TREE_LANGUAGES.has(l))
      ? []
      : ["no folder tree (a ```text block of every file it adds)"]),
    ...(langs.some((l) => !NOT_CODE_LANGUAGES.has(l))
      ? []
      : ["no interface declarations (a fenced block in the repository's language)"]),
  ];
}
