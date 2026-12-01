/**
 * Stackra file contract:
 * Purpose: `treeEntries(text)`, the paths of the folder trees (```text or ```tree blocks) under a document's
 *          `Components` and `Files and folders` headings, subsections included.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { TREE_LANGUAGES } from "#core/constants/tree-languages.constant";
import { fences } from "#core/functions/fences.function";
import { sectionsOf } from "#core/functions/sections-of.function";
import { stripComments } from "#core/functions/strip-comments.function";
import { treePaths } from "#core/functions/tree-paths.function";

/**
 * The paths the document's folder trees list.
 *
 * @param text - a plan, or a small spec's `## Design` section.
 * @returns every tree entry's path.
 * @example
 * treeEntries("## Components\n```text\nsrc/\n└── a.ts\n```"); // ["src", "src/a.ts"]
 */
export function treeEntries(text: string): string[] {
  return sectionsOf(stripComments(text), /^(?:Components|Files and folders)\b/).flatMap(
    ({ text: part }) => {
      const { langs, bodies } = fences(part);
      return bodies.filter((_, i) => TREE_LANGUAGES.has(langs[i] ?? "")).flatMap(treePaths);
    },
  );
}
