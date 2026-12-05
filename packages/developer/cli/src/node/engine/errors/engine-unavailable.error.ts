/**
 * Stackra file contract:
 * Purpose: `EngineUnavailableError`, the engine cannot be delivered or found: an unsupported platform, a version with
 *          no pinned checksum, an unreachable host with an empty cache (the offline case), a host that answers with an
 *          error, or a cache another run still holds. Its message always says the next step.
 * Boundary: never thrown after a file was run; a partly downloaded archive stays in the cache so the next run resumes.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 ("a clear message when the cache is empty and there is no
 *                     network").
 */

/**
 * The engine is not available.
 *
 * @example
 * throw new EngineUnavailableError("the engine is not in the cache: run `stackra engine fetch`");
 */
export class EngineUnavailableError extends Error {
  /**
   * @param message - what is missing and the next step.
   */
  constructor(message: string) {
    super(message);
    this.name = "EngineUnavailableError";
  }
}
