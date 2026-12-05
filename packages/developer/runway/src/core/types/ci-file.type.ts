/**
 * Stackra file contract:
 * Purpose: `CiFile`, one file a `CiRenderer` writes: its repository-relative path and its full text, generated header
 *          included.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (amendment 2026-12-05); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One rendered CI file. */
export type CiFile = {
  /** Where it goes, relative to the repository root with `/` separators (`.github/workflows/ci.yml`). */
  readonly path: string;

  /** Its exact text, ending with one newline. `stackra gen --check` compares it byte for byte. */
  readonly text: string;
};
