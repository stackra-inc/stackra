/**
 * Stackra file contract:
 * Purpose: `logCacheFailure`: logs a failed KV call of the packument cache by its kind only.
 * Boundary: logging only; the key names a package, never a token, and is not logged either.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 3: KV is a cache); STA-2154.
 */

/**
 * Logs a failed KV call of the packument cache by the operation and the error's name and message.
 *
 * @example
 * logCacheFailure("write", error); // stackra-registry packument cache write failed: Error: KV PUT failed: 429
 */
export const logCacheFailure = (operation: string, error: unknown): void =>
  console.error(
    "stackra-registry",
    `packument cache ${operation} failed:`,
    error instanceof Error ? `${error.name}: ${error.message}` : "unknown error",
  );
