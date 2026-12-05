/**
 * Stackra file contract:
 * Purpose: `EngineVersionMismatchError`, an engine or an app that names a version other than this CLI's pin
 *          (questionnaire R16: "refuse a bundled engine that differs from the pin"). Its message names both versions
 *          and where the other one came from.
 * Boundary: thrown before the engine is asked to build or run anything, so the engine's parser never rewrites the
 *           app's package.json to its own version (questionnaire W, "version coupling").
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (R16).
 */

/**
 * The engine's version is not the pinned one.
 *
 * @example
 * throw new EngineVersionMismatchError("1.58.10", "1.58.8", "the engine at /usr/local/bin/x");
 */
export class EngineVersionMismatchError extends Error {
  /** The version this CLI pins. */
  readonly expected: string;

  /** The version found. */
  readonly actual: string;

  /**
   * @param expected - this CLI's pinned version.
   * @param actual - the version found.
   * @param source - what reported `actual` (a binary path, or a package.json key).
   */
  constructor(expected: string, actual: string, source: string) {
    super(
      `this Stackra runs engine ${expected} exactly, but ${source} is ${actual}: ` +
        // The old key is fixed by moving to the new one, not by editing it in place.
        (source.includes("stackra.encore")
          ? `set stackra.engine to ${expected} and remove stackra.encore, `
          : `make it ${expected}, `) +
        `or use the Stackra release that pins ${actual}`,
    );
    this.name = "EngineVersionMismatchError";
    this.expected = expected;
    this.actual = actual;
  }
}
