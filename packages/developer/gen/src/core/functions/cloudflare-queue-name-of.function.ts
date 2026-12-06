/**
 * Stackra file contract:
 * Purpose: `cloudflareQueueNameOf`, the Cloudflare Queues name of a queue gen writes into a Workers service's build
 *          facts: the engine's topic name for the same resource (`encoreNameOf`, so a locked or adopted name carries
 *          over and an app moves between targets without renaming a queue), folded into what Queues accepts: lower
 *          case letters, digits and dashes.
 * Boundary: pure. Queues allows at most 63 characters; a longer name throws, naming the remedy (adopt a shorter name in
 *           `defineService({ encore })`), rather than cut a name two queues might then share.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4); ADR 0294 (decision 20: one formula per identity); STA-2933.
 */

/** The longest queue name Cloudflare Queues accepts. */
const MAX_LENGTH = 63;

/**
 * The Queues name of the engine topic name `name`.
 *
 * @throws RangeError when the folded name is empty or longer than Queues accepts.
 * @example
 * cloudflareQueueNameOf("billing-queue-default"); // "billing-queue-default"
 * cloudflareQueueNameOf("Finance_Jobs"); // "finance-jobs"
 */
export function cloudflareQueueNameOf(name: string): string {
  const folded = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
  if (folded === "" || folded.length > MAX_LENGTH)
    throw new RangeError(
      `Queue name "${name}" does not fold into a Cloudflare Queues name of 1 to ${MAX_LENGTH} characters: adopt a shorter name in defineService({ encore })`,
    );
  return folded;
}
