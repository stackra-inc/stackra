/**
 * Stackra file contract:
 * Purpose: `ComposeIssue`, one refusal of the Compose target's planners: a stable code and a message that says what
 *          to change.
 * Boundary: type only. Codes and messages name no engine vendor (plan A48; owner ruling 1 of 2026-12-04).
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A48.
 */

/** One Compose refusal. */
export type ComposeIssue = {
  /** A stable code (`compose_image_unpinned`, `compose_secret_undeclared`, …). */
  readonly code: string;
  /** What is wrong and what to change. */
  readonly message: string;
};
