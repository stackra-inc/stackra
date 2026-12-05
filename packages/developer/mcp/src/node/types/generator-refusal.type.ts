/**
 * Stackra file contract:
 * Purpose: `GeneratorRefusal`, why a generator wrote nothing: a stable snake_case code (`invalid_input`,
 *          `member_unknown`, `not_a_service`, `file_exists`, `path_escape`, `permission_missing`,
 *          `table_name_unavailable`), what was wrong and what to do.
 * Boundary: type only. A refusal is decided before the first write, so a refused run leaves the repository as it was.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (refuse an unknown member, an existing file and a path escape).
 */

/** A generator's refusal. */
export type GeneratorRefusal = {
  /** The snake_case code. */
  readonly code: string;

  /** What was wrong, in one or a few sentences. */
  readonly message: string;

  /** What to change so the next call passes. */
  readonly fix: string;
};
