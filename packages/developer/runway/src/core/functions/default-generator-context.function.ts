/**
 * Stackra file contract:
 * Purpose: `defaultGeneratorContext(environment, project)`, the generator context a real vault run uses (STA-3858):
 *          Web Crypto's `getRandomValues` for randomness, and the clock.
 * Boundary: pure apart from randomness and time; it makes no value itself (`generateSecret` does).
 *           Isomorphic because `globalThis.crypto` exists in Node and in Workers.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";

/**
 * The context of a real run.
 *
 * @example
 * generateSecret(spec, defaultGeneratorContext("staging", "billing"));
 */
export function defaultGeneratorContext(
  environment: string,
  project: string,
): SecretGeneratorContext {
  return {
    environment,
    project,
    random: (bytes) => globalThis.crypto.getRandomValues(new Uint8Array(bytes)),
    now: () => new Date(),
  };
}
