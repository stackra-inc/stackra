/**
 * Stackra file contract:
 * Purpose: `NOT_CODE_LANGUAGES`, the fence languages that declare no interface: trees, diagrams, data, shell
 *          sessions and prose (the empty language too).
 * Boundary: a frozen set.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, FR-30); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Lower-cased fence languages. */
export const NOT_CODE_LANGUAGES: ReadonlySet<string> = new Set(
  "|text|txt|plaintext|tree|mermaid|plantuml|dot|md|markdown|yaml|yml|json|jsonc|toml|ini|csv|sh|bash|zsh|shell|console|diff".split(
    "|",
  ),
);
