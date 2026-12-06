/**
 * Stackra file contract:
 * Purpose: `durableObjectTag(className)`, the wrangler migration tag that creates one Durable Object class of a
 *          generated Workers service: `<ClassName>-v1`, named by the class so a tag never depends on which other classes a
 *          deploy carries and a deploy can compare it with the Worker's live `migration_tag`.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4).
 */

/**
 * The tag of the migration that creates `className`.
 *
 * @example
 * durableObjectTag("LockObject"); // "LockObject-v1"
 */
export function durableObjectTag(className: string): string {
  return `${className}-v1`;
}
